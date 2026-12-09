import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const snapshot = JSON.parse(readFileSync(new URL("../src/dados/snapshot.json", import.meta.url), "utf8")) as {
  geradoEm: string;
  ofertas: { slug: string; categoriaSlug: string; disponivel: boolean; preco: number; selo: { descontoReal: number | null; precoTipico: number | null } }[];
};
const horaSP = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(snapshot.geradoEm));

test.describe("abertura", () => {
  test("a home abre com h1 'Achados de hoje', a frase dos 60 dias e as pílulas de prova", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Achados de hoje");
    await expect(page.getByText("Cada preço comparado com o histórico de 60 dias da própria loja.")).toBeVisible();
    const provas = page.locator("[data-provas]");
    await expect(provas).toContainText(`${snapshot.ofertas.length} ofertas conferidas`);
    await expect(provas).toContainText(`Atualizado às ${horaSP}`);
    await expect(provas.getByRole("link", { name: "Como sabemos?" })).toHaveAttribute("href", "/como-funciona");
  });

  test("o h1 antigo não existe mais", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Ofertas com histórico de preço de verdade")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });

  test("a 390px as pílulas ficam numa linha que desliza; a 1280px ficam à direita do título", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator("[data-provas]")).toHaveCSS("overflow-x", "auto");
    await page.setViewportSize({ width: 1280, height: 900 });
    const h1 = await page.locator("h1").boundingBox();
    const provas = await page.locator("[data-provas]").boundingBox();
    expect(provas!.x).toBeGreaterThan(h1!.x + h1!.width);
  });
});

test.describe("destaque", () => {
  test("mostra 'Você economiza R$' quando tem desconto real, com o valor típico menos preço", async ({ page }) => {
    await page.goto("/");
    const destaque = page.locator(".destaque");
    await expect(destaque).toContainText(/Você economiza R\$/);
    const href = await destaque.locator("a.destaque-corpo").getAttribute("href");
    const o = snapshot.ofertas.find((x) => `/oferta/${x.slug}` === href)!;
    const esperado = (o.selo.precoTipico! - o.preco).toFixed(2).replace(".", ",");
    await expect(destaque.locator(".economia")).toContainText(esperado);
  });

  test("o ícone da categoria anima ao passar o mouse (mesma animação de /categorias)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const icone = page.locator(".destaque .cat-ic");
    await expect(icone).toBeVisible();
    const antes = await icone.evaluate((el) => getComputedStyle(el).transform);
    await page.locator(".destaque a.destaque-corpo").hover();
    await expect.poll(() => icone.evaluate((el) => getComputedStyle(el).transform)).not.toBe(antes);
  });
});

test.describe("trilhos", () => {
  test("Despencou agora é um trilho: a 1280px as setas aparecem; a 1024px, onde ele transborda, Avançar rola e Voltar volta", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    await expect(trilho).toHaveCSS("overflow-x", "auto");
    const proximo = secao.locator("[data-trilho-proximo]");
    const anterior = secao.locator("[data-trilho-anterior]");
    await expect(proximo).toBeVisible();
    await expect(anterior).toBeVisible();
    expect((await proximo.boundingBox())!.width).toBeGreaterThanOrEqual(44);

    await page.setViewportSize({ width: 1024, height: 900 });
    const cabe = await trilho.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    test.skip(!cabe, "o snapshot de hoje tem poucas quedas: o trilho não transborda");
    await expect(anterior).toBeDisabled();
    await proximo.click();
    await expect.poll(() => trilho.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect(anterior).toBeEnabled();
    await anterior.click();
    await expect.poll(() => trilho.evaluate((el) => el.scrollLeft)).toBe(0);
  });

  test("Avançar rola 80% da largura visível", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto("/");
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    const cabe = await trilho.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    test.skip(!cabe, "o snapshot de hoje tem poucas quedas: o trilho não transborda");
    const largura = await trilho.evaluate((el) => el.clientWidth);
    await secao.locator("[data-trilho-proximo]").click();
    const rolou = await trilho.evaluate((el) => el.scrollLeft);
    const maximo = await trilho.evaluate((el) => el.scrollWidth - el.clientWidth);
    // O snap alinha ao card mais perto, então a conferência é por faixa e pelo limite do fim.
    expect(rolou).toBeGreaterThanOrEqual(Math.min(maximo, largura * 0.4) - 1);
    expect(rolou).toBeLessThanOrEqual(Math.min(maximo, largura * 0.8 + largura * 0.3) + 1);
  });

  test("a 390px as setas não aparecem", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator("[data-trilho-proximo]").first()).toBeHidden();
  });

  test.describe("sem JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("as setas não aparecem e o trilho rola pelo scroll", async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 900 });
      await page.goto("/");
      await expect(page.locator("[data-trilho-proximo]").first()).toBeHidden();
      const trilho = page.locator('[data-vitrine="h-despencou"] [data-trilho]');
      await expect(trilho).toHaveCSS("overflow-x", "auto");
      // O snap é obrigatório: rolar para o início do segundo card é o que "fica".
      const rolou = await trilho.evaluate((el) => {
        const segundo = el.querySelectorAll<HTMLElement>(":scope > li")[1];
        el.scrollLeft = segundo ? segundo.offsetLeft - 4 : 0;
        return { rolavel: el.scrollWidth > el.clientWidth, x: el.scrollLeft };
      });
      if (rolou.rolavel) expect(rolou.x).toBeGreaterThan(0);
    });
  });

  test("a 1920px o trilho tem 6 colunas inteiras e a primeira linha de cards cabe sem corte", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/");
    const trilho = page.locator("[data-trilho]").first();
    const m = await trilho.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const cards = [...el.querySelectorAll<HTMLElement>(":scope > li")].map((li) => li.getBoundingClientRect());
      const gap = parseFloat(getComputedStyle(el).columnGap);
      const pad = parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).paddingRight);
      return { largura: r.width - pad, cartas: cards.length, w: cards[0]!.width, gap, inteiros: cards.filter((c) => c.left >= r.left - 1 && c.right <= r.right + 1).length };
    });
    // Seis colunas cabem (o snapshot de exemplo pode ter menos de 6 ofertas num trilho).
    expect(m.w * 6 + m.gap * 5).toBeLessThanOrEqual(m.largura + 1);
    expect(m.inteiros).toBe(Math.min(m.cartas, 6));
  });
});

test.describe("Achados gamer e não repetição", () => {
  test("o bloco escuro aparece com ofertas de games e nenhum produto repete entre destaque e vitrines", async ({ page }) => {
    await page.goto("/");
    const gamer = page.locator('[data-vitrine="h-gamer"]');
    const jogos = new Set(snapshot.ofertas.filter((o) => o.categoriaSlug === "games").map((o) => `/oferta/${o.slug}`));
    const temGames = jogos.size > 0;
    test.skip(!temGames, "o snapshot não tem ofertas de games");
    await expect(gamer.getByRole("heading", { level: 2, name: "Achados gamer" })).toBeVisible();
    const links = await gamer.locator("li a[href^='/oferta/']").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) expect(jogos.has(l), l).toBe(true);
    await expect(gamer).toHaveCSS("background-color", "rgb(22, 18, 31)");
    await expect(gamer.getByRole("link", { name: /Ver tudo/ })).toHaveAttribute("href", "/categoria/games");

    const destaque = await page.locator(".destaque a.destaque-corpo").getAttribute("href");
    const todos = [destaque ?? ""];
    for (const v of await page.locator("section[data-vitrine]").all()) {
      todos.push(...(await v.locator("li a[href^='/oferta/']").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""))));
    }
    expect(todos.length).toBe(new Set(todos).size);
  });
});
