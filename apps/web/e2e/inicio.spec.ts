import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

const snapshot = JSON.parse(readFileSync(new URL("../src/dados/snapshot.json", import.meta.url), "utf8")) as {
  geradoEm: string;
  ofertas: { slug: string; categoriaSlug: string; disponivel: boolean; preco: number; selo: { descontoReal: number | null; precoTipico: number | null } }[];
};
const horaSP = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(snapshot.geradoEm));

test.describe("abertura", () => {
  test("a home abre na faixa amarela com o h1 da promessa, a frase dos 60 dias e as pílulas de prova", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Achado bom é preço que caiu de verdade.");
    await expect(page.getByText("Achados de hoje", { exact: true })).toBeVisible();
    await expect(page.getByText(/Cada preço comparado com o histórico de 60 dias da própria loja/)).toBeVisible();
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

  test("a 390px as pílulas ficam numa linha que desliza e a etiqueta some; a 1280px a etiqueta fica à direita do texto", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator("[data-provas]")).toHaveCSS("overflow-x", "auto");
    await expect(page.locator(".abertura-arte")).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 900 });
    const h1 = await page.locator("h1").boundingBox();
    const provas = await page.locator("[data-provas]").boundingBox();
    const arte = await page.locator(".abertura-arte").boundingBox();
    expect(provas!.y).toBeGreaterThan(h1!.y + h1!.height);
    expect(arte!.x).toBeGreaterThan(h1!.x + h1!.width);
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

/** Deixa o trilho com 10 cards (clona os que já existem), para os testes não dependerem do tamanho do snapshot do dia. */
async function encher(page: Page, vitrine = "h-despencou", n = 10): Promise<void> {
  await page.locator(`[data-vitrine="${vitrine}"] [data-trilho]`).evaluate((el, n) => {
    const itens = [...el.querySelectorAll<HTMLElement>(":scope > li")];
    for (let i = 0; el.children.length < n; i++) el.appendChild(itens[i % itens.length]!.cloneNode(true));
  }, n);
}
const rolagem = (trilho: Locator) => trilho.evaluate((el) => el.scrollLeft);

test.describe("trilhos", () => {
  test("a 1280px as setas aparecem; Avançar rola e Voltar volta, e as pontas desabilitam", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await encher(page);
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    await expect(trilho).toHaveCSS("overflow-x", "auto");
    const proximo = secao.locator("[data-trilho-proximo]");
    const anterior = secao.locator("[data-trilho-anterior]");
    await expect(proximo).toBeVisible();
    await expect(anterior).toBeVisible();
    expect((await proximo.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await expect(anterior).toBeDisabled();
    await proximo.click();
    await expect.poll(() => rolagem(trilho)).toBeGreaterThan(0);
    await expect(anterior).toBeEnabled();
    await anterior.click();
    await expect.poll(() => rolagem(trilho)).toBe(0);
  });

  test("Avançar rola 80% da largura visível (movimento reduzido: direto, sem rolagem suave)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await encher(page);
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    const largura = await trilho.evaluate((el) => el.clientWidth);
    await secao.locator("[data-trilho-proximo]").click();
    // O snap alinha ao início do card mais perto de 80%: a faixa é de um card (cerca de 240px) para cada lado.
    await expect.poll(() => rolagem(trilho)).toBeGreaterThan(largura * 0.8 - 260);
    expect(await rolagem(trilho)).toBeLessThan(largura * 0.8 + 260);
  });

  test("sem o que rolar as setas somem (nada de botões mortos), e voltam quando o trilho enche", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/");
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    await trilho.evaluate((el) => {
      while (el.children.length > 2) el.lastElementChild!.remove();
    });
    await expect(secao.locator("[data-trilho-proximo]")).toBeHidden();
    await expect(secao.locator("[data-trilho-anterior]")).toBeHidden();
    await encher(page);
    await expect(secao.locator("[data-trilho-proximo]")).toBeVisible(); // só 6 de 10 cabem em 1920px
    await expect(secao.locator("[data-trilho-anterior]")).toBeVisible();
  });

  test("no fim do trilho o foco passa para a outra seta, sem se perder", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await encher(page);
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    const proximo = secao.locator("[data-trilho-proximo]");
    await proximo.focus();
    for (let i = 0; i < 12 && (await proximo.isEnabled()); i++) {
      await page.keyboard.press("Enter");
      await page.waitForTimeout(450);
    }
    await expect(proximo).toBeDisabled();
    await expect(secao.locator("[data-trilho-anterior]")).toBeFocused();
    expect(await trilho.evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1)).toBe(true);
  });

  test("com movimento reduzido, de ponta a ponta num salto só, o foco continua numa seta", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await encher(page, "h-despencou", 5); // só um pouco mais larga que a janela: um salto vai de uma ponta à outra
    const secao = page.locator('[data-vitrine="h-despencou"]');
    const trilho = secao.locator("[data-trilho]");
    const proximo = secao.locator("[data-trilho-proximo]");
    const anterior = secao.locator("[data-trilho-anterior]");
    await proximo.focus();
    await page.keyboard.press("Enter");
    await expect(proximo).toBeDisabled();
    await expect(anterior).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => rolagem(trilho)).toBe(0);
    await expect(anterior).toBeDisabled();
    await expect(proximo).toBeFocused();
  });

  test("a 390px as setas não aparecem", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await encher(page);
    await expect(page.locator("[data-trilho-proximo]").first()).toBeHidden();
  });

  test.describe("sem JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("as setas não aparecem e o trilho rola pelo scroll", async ({ page }) => {
      // Sem JS não dá para clonar no navegador: o HTML da home vem com o trilho repetido até 10 cards.
      await page.route("**/", async (rota) => {
        const resposta = await rota.fetch();
        const html = (await resposta.text()).replace(/(<ul[^>]*data-trilho[^>]*>)([\s\S]*?)(<\/ul>)/, (_t, ini: string, meio: string, fim: string) => ini + meio.repeat(10) + fim);
        await rota.fulfill({ response: resposta, body: html });
      });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
      await expect(page.locator("[data-trilho-proximo]").first()).toBeHidden();
      const trilho = page.locator("[data-trilho]").first();
      await expect(trilho).toHaveCSS("overflow-x", "auto");
      // O snap é obrigatório: rolar para o início do segundo card é o que "fica".
      const r = await trilho.evaluate((el) => {
        const transborda = el.scrollWidth > el.clientWidth;
        el.scrollLeft = (el.querySelectorAll<HTMLElement>(":scope > li")[1] as HTMLElement).offsetLeft - 4;
        return { transborda, x: el.scrollLeft };
      });
      expect(r.transborda).toBe(true);
      expect(r.x).toBeGreaterThan(0);
    });
  });

  test("a 1920px, com 10 cards no trilho, exatamente 6 aparecem inteiros", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/");
    await encher(page);
    const inteiros = await page.locator('[data-vitrine="h-despencou"] [data-trilho]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      const cards = [...el.querySelectorAll<HTMLElement>(":scope > li")].map((li) => li.getBoundingClientRect());
      return { total: cards.length, inteiros: cards.filter((c) => c.left >= r.left - 1 && c.right <= r.right + 1).length };
    });
    expect(inteiros).toEqual({ total: 10, inteiros: 6 });
  });
});

test.describe("Achados gamer e não repetição", () => {
  test("o bloco escuro aparece com ofertas de games e nenhum produto repete entre destaque e vitrines", async ({ page }) => {
    await page.goto("/");
    const gamer = page.locator('[data-vitrine="h-gamer"]');
    const jogos = new Set(snapshot.ofertas.filter((o) => o.categoriaSlug === "games").map((o) => `/oferta/${o.slug}`));
    // O bloco existe se e só se sobram 2 ou mais games para ele (a regra com 1 e 2+ está nos testes de vitrines).
    const links = await gamer.locator("li a[href^='/oferta/']").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    expect(await gamer.count() === 1, "bloco presente").toBe(links.length >= 2);
    if (links.length >= 2) {
      await expect(gamer.getByRole("heading", { level: 2, name: "Achados gamer" })).toBeVisible();
      for (const l of links) expect(jogos.has(l), l).toBe(true);
      await expect(gamer).toHaveCSS("background-color", "rgb(22, 18, 31)");
      await expect(gamer.getByRole("link", { name: /Ver tudo/ })).toHaveAttribute("href", "/categoria/games");
    }

    const destaque = await page.locator(".destaque a.destaque-corpo").getAttribute("href");
    const todos = [destaque ?? ""];
    for (const v of await page.locator("section[data-vitrine]").all()) {
      todos.push(...(await v.locator("li a[href^='/oferta/']").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""))));
    }
    expect(todos.length).toBe(new Set(todos).size);
  });
});
