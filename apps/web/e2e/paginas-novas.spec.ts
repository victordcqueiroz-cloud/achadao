import { expect, test, type Page } from "@playwright/test";
import snapshot from "../src/dados/snapshot.json" with { type: "json" };

const FAVORITOS = "achadao:favoritos";
const slugs = snapshot.ofertas.map((o) => o.slug);

const lerJson = (page: Page, chave: string) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? "null") as unknown, chave);

test("/categorias lista todas as categorias do snapshot com contagem e \"Achados gamer\" primeiro; cada cartão linka /categoria/slug", async ({ page }) => {
  await page.goto("/categorias");
  const cartoes = page.locator("[data-categorias] a");
  await expect(cartoes).toHaveCount(snapshot.categorias.length);
  await expect(cartoes.first()).toContainText("Achados gamer");
  await expect(cartoes.first()).toHaveAttribute("href", "/categoria/games");
  for (const c of snapshot.categorias) {
    const link = page.locator(`[data-categorias] a[href="/categoria/${c.slug}"]`);
    await expect(link).toHaveCount(1);
    await expect(link).toContainText(String(c.total));
  }
});

test("/salvos vazio mostra \"Nada salvo ainda\" e o botão Ver ofertas", async ({ page }) => {
  await page.goto("/salvos");
  await expect(page.getByText("Nada salvo ainda")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver ofertas" })).toHaveAttribute("href", "/");
});

test("/salvos com 2 favoritos mostra 2 cards e remover tira da lista", async ({ page }) => {
  await page.addInitScript(([chave, a, b]) => localStorage.setItem(chave as string, JSON.stringify([a, b])), [FAVORITOS, slugs[0], slugs[1]]);
  await page.goto("/salvos");
  const cards = page.locator("[data-salvos-lista] .card");
  await expect(cards).toHaveCount(2);
  await cards.first().locator("button[data-favorito]").click();
  await expect(cards).toHaveCount(1);
  expect(((await lerJson(page, FAVORITOS)) as string[]).length).toBe(1);
});

test("abrir /oferta/x registra em Vistos e /mais mostra o item; Limpar esvazia", async ({ page }) => {
  await page.goto(`/oferta/${slugs[0]}`);
  await expect.poll(() => lerJson(page, "achadao:vistos")).toEqual([slugs[0]]);
  await page.goto(`/oferta/${slugs[1]}`);
  await expect.poll(() => lerJson(page, "achadao:vistos")).toEqual([slugs[1], slugs[0]]);
  await page.goto("/mais");
  const itens = page.locator("[data-vistos-lista] a");
  await expect(itens).toHaveCount(2);
  await expect(itens.first()).toHaveAttribute("href", `/oferta/${slugs[1]}`);
  await page.getByRole("button", { name: "Limpar vistos" }).click();
  await expect(itens).toHaveCount(0);
  await expect(page.getByText("Nada visto ainda")).toBeVisible();
  expect(await lerJson(page, "achadao:vistos")).toEqual([]);
});

test("/mais: a sanfona \"Como funcionam os selos\" abre e mostra exemplos de selo", async ({ page }) => {
  await page.goto("/mais");
  const sanfona = page.locator("details.acc");
  await expect(sanfona.locator(".selo")).toHaveCount(6);
  await expect(sanfona.locator(".selo").first()).toBeHidden();
  await sanfona.getByText("Como funcionam os selos").click();
  await expect(sanfona).toHaveAttribute("open", "");
  await expect(sanfona.locator(".selo").first()).toBeVisible();
  await expect(sanfona.getByText("Exemplo").first()).toBeVisible();
  for (const v of ["bom", "neutro", "maquiado", "formacao"]) await expect(sanfona.locator(`.selo-${v}`).first()).toHaveCount(1);
});

test("/mais: escolher Escuro põe data-tema=escuro e sobrevive ao recarregar; Automático tira", async ({ page }) => {
  await page.goto("/mais");
  const html = page.locator("html");
  const grupo = page.getByRole("group", { name: "Tema" });
  await expect(grupo.getByRole("button", { name: "Automático" })).toHaveAttribute("aria-pressed", "true");
  await grupo.getByRole("button", { name: "Escuro" }).click();
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await expect(grupo.getByRole("button", { name: "Escuro" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await expect(grupo.getByRole("button", { name: "Escuro" })).toHaveAttribute("aria-pressed", "true");
  await grupo.getByRole("button", { name: "Claro" }).click();
  await expect(html).toHaveAttribute("data-tema", "claro");
  await grupo.getByRole("button", { name: "Automático" }).click();
  await expect(html).not.toHaveAttribute("data-tema", /.*/);
  expect(await page.evaluate(() => localStorage.getItem("achadao:tema"))).toBe("auto");
});

test("/mais: armazenamento bloqueado não quebra o tema nem os vistos", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("bloqueado");
    };
  });
  await page.goto("/mais");
  await page.getByRole("group", { name: "Tema" }).getByRole("button", { name: "Escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  await expect(page.getByText("Nada visto ainda")).toBeVisible();
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const rota of ["/salvos", "/mais"]) {
    test(`${rota} mostra o aviso do noscript`, async ({ page }) => {
      await page.goto(rota);
      const aviso = await page.locator("main noscript").evaluate((n) => n.textContent ?? "");
      expect(aviso).toContain("precisam de JavaScript");
    });
  }
});

test("/salvos: falha ao carregar as ofertas mostra mensagem honesta com link para tentar de novo", async ({ page }) => {
  await page.addInitScript(([chave, a]) => localStorage.setItem(chave as string, JSON.stringify([a])), [FAVORITOS, slugs[0]]);
  await page.route("**/busca.json", (r) => r.abort());
  await page.goto("/salvos");
  await expect(page.getByText("Não foi possível carregar as ofertas agora.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Tentar de novo" })).toBeVisible();
});

test.describe("ícones animados em /categorias", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const card = (page: Page) => page.locator('[data-categorias] a[href="/categoria/casa"]');
  const teto = (page: Page) => card(page).locator(".teto");
  const transform = (page: Page) => teto(page).evaluate((el) => getComputedStyle(el).transform);

  test("com o mouse em cima o telhado da casa entra; ao sair volta", async ({ page }) => {
    await page.goto("/categorias");
    await expect(teto(page)).toHaveCSS("opacity", "0");
    const antes = await transform(page);
    expect(antes).not.toBe("none");
    await card(page).hover();
    await expect.poll(() => transform(page)).toBe("none");
    await expect(teto(page)).toHaveCSS("opacity", "1");
    await page.mouse.move(5, 5);
    await expect.poll(() => transform(page)).toBe(antes);
  });

  test("o foco do teclado também anima, e o cartão mantém a cor de fundo", async ({ page }) => {
    await page.goto("/categorias");
    const cor = await card(page).evaluate((el) => getComputedStyle(el).backgroundColor);
    await card(page).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(card(page)).toBeFocused();
    await expect(teto(page)).toHaveCSS("opacity", "1");
    expect(await card(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(cor);
  });

  test("com movimento reduzido mostra a pose final, sem animação", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/categorias");
    await expect(teto(page)).toHaveCSS("opacity", "1");
    await expect(teto(page)).toHaveCSS("transform", "none");
  });
});

test("/salvos: card recriado depois de remover outro continua inclinando com o mouse", async ({ page }) => {
  await page.addInitScript(([chave, a, b]) => {
    if (!sessionStorage.getItem("semeado")) {
      localStorage.setItem(chave as string, JSON.stringify([a, b]));
      sessionStorage.setItem("semeado", "1");
    }
  }, [FAVORITOS, slugs[0], slugs[1]]);
  await page.goto("/salvos");
  const cards = page.locator("[data-salvos-lista] .card");
  await expect(cards).toHaveCount(2);
  await cards.first().locator("button[data-favorito]").click();
  await expect(cards).toHaveCount(1);
  const unico = cards.first();
  const caixa = (await unico.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  await page.mouse.move(caixa.x + caixa.width * 0.2, caixa.y + caixa.height * 0.2);
  await page.mouse.move(caixa.x + caixa.width * 0.25, caixa.y + caixa.height * 0.22);
  await expect.poll(() => unico.evaluate((el) => el.style.getPropertyValue("--ry"))).not.toBe("");
});

test("/mais: Limpar durante o carregamento não repovoa a lista", async ({ page }) => {
  await page.addInitScript(([a]) => {
    if (!sessionStorage.getItem("semeado")) {
      localStorage.setItem("achadao:vistos", JSON.stringify([a]));
      sessionStorage.setItem("semeado", "1");
    }
  }, [slugs[0]]);
  let liberar: () => void = () => {};
  const segurado = new Promise<void>((r) => (liberar = r));
  await page.route("**/busca.json", async (rota) => {
    await segurado;
    await rota.continue();
  });
  await page.goto("/mais");
  await page.getByRole("button", { name: "Limpar vistos" }).click();
  await expect(page.getByText("Nada visto ainda")).toBeVisible();
  liberar();
  await page.waitForTimeout(500);
  await expect(page.locator("[data-vistos-lista] a")).toHaveCount(0);
  await expect(page.getByText("Nada visto ainda")).toBeVisible();
});

test("Cupons mostra a ilustração (svg aria-hidden), a frase honesta de que ainda não há cupons e o botão \"Ver ofertas\"", async ({ page }) => {
  await page.goto("/cupons");
  const ilustracao = page.locator("main svg[data-ilustracao-cupom]");
  await expect(ilustracao).toHaveCount(1);
  await expect(ilustracao).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByText("Ainda não há cupons")).toBeVisible();
  await expect(page.getByText("O Achadão ainda não tem cupons. Quando tiver, cada cupom vai mostrar quando foi testado pela última vez.")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/comunidade/i);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Cupons do Achadão: ainda não há cupons. Veja as ofertas com histórico de preço.");
  await expect(page.getByRole("link", { name: "Ver ofertas" })).toHaveAttribute("href", "/");
  // honestidade: nenhum cupom de exemplo
  await expect(page.locator("main")).not.toContainText(/c[oó]digo|R\$/i);
});

test("Como funciona tem 3 passos numerados (guardamos o preço, comparamos com o típico, mostramos o selo) e exemplos dos selos", async ({ page }) => {
  await page.goto("/como-funciona");
  const passos = page.locator("ol[data-passos] > li");
  await expect(passos).toHaveCount(3);
  await expect(passos.nth(0)).toContainText("Guardamos o preço");
  await expect(passos.nth(1)).toContainText("Comparamos com o típico");
  await expect(passos.nth(2)).toContainText("Mostramos o selo");
  const exemplos = page.locator("[data-exemplos-selo] .exemplo");
  await expect(exemplos).toHaveCount(6);
  await expect(exemplos.first().getByText("Exemplo")).toBeVisible();
  for (const v of ["bom", "neutro", "maquiado", "formacao"]) await expect(page.locator(`[data-exemplos-selo] .selo-${v}`).first()).toBeVisible();
  await expect(page.getByText("links de afiliado", { exact: false }).first()).toBeVisible();
});
