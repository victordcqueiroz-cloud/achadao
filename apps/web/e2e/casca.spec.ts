import { expect, test } from "@playwright/test";

const ROTULOS = ["Início", "Categorias", "Salvos", "Cupons", "Mais"];

test("a 390px a barra de baixo tem 5 links (Início, Categorias, Salvos, Cupons, Mais) e /cupons marca Cupons com aria-current", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/cupons");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav.getByRole("link")).toHaveCount(5);
  for (const r of ROTULOS) await expect(nav.getByRole("link", { name: new RegExp(`^${r}`) })).toBeVisible();
  await expect(nav).toHaveCSS("position", "fixed");
  const caixa = await nav.boundingBox();
  const janela = page.viewportSize()?.height ?? 0;
  expect(janela - ((caixa?.y ?? 0) + (caixa?.height ?? 0))).toBeLessThanOrEqual(1);
  for (const l of await nav.getByRole("link").all()) expect((await l.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  const atuais = nav.locator('a[aria-current="page"]');
  await expect(atuais).toHaveCount(1);
  await expect(atuais).toContainText("Cupons");
});

test("a 1280px os links ficam no cabeçalho, sem Categorias, e a busca tem botão de enviar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav).toHaveCSS("position", "static");
  await expect(nav.getByRole("link", { name: /^Categorias/ })).toBeHidden();
  for (const r of ["Início", "Salvos", "Cupons", "Mais"]) await expect(nav.getByRole("link", { name: new RegExp(`^${r}`) })).toBeVisible();
  await expect(page.locator("form[role=search] button[type=submit]")).toBeVisible();
  // O cabeçalho cabe numa linha só: o logo e os links ficam alinhados.
  const marca = await page.locator(".marca").boundingBox();
  const link = await nav.getByRole("link", { name: /^Cupons/ }).boundingBox();
  expect(Math.abs((link?.y ?? 0) + (link?.height ?? 0) / 2 - ((marca?.y ?? 999) + (marca?.height ?? 0) / 2))).toBeLessThan(12);
});

test("a 390px, ao rolar 400px, a linha do logo some e a busca continua visível no topo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await expect(page.locator(".marca")).toBeVisible();
  await page.mouse.wheel(0, 400);
  await expect(page.locator("header.topo")).toHaveClass(/recolhido/);
  await expect(page.locator(".marca")).toBeHidden();
  const y = (await page.locator("#q").boundingBox())?.y ?? -1;
  expect(y).toBeGreaterThanOrEqual(0);
  expect(y).toBeLessThanOrEqual(80);
});

test("a 375px o último elemento do rodapé não fica atrás da barra", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  const ultimo = await page.locator("footer.rodape a, footer.rodape span, footer.rodape p").last().boundingBox();
  const barra = await page.getByRole("navigation", { name: "Principal" }).boundingBox();
  expect((ultimo?.y ?? 9999) + (ultimo?.height ?? 0)).toBeLessThanOrEqual(barra?.y ?? 0);
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("enviar a busca abre /busca?q=", async ({ page }) => {
    await page.goto("/");
    await page.locator("#q").fill("fone");
    await page.locator("form[role=search] button[type=submit]").click();
    await expect(page).toHaveURL(/\/busca\?q=fone$/);
  });
});

test("favoritar uma oferta atualiza o número de Salvos", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  // Localiza pelo href: com o número visível, o nome acessível passa a ser "1 salvo Salvos".
  const salvos = page.getByRole("navigation", { name: "Principal" }).locator('a[href="/salvos"]');
  await expect(salvos.locator("[data-contador-salvos]")).toBeHidden();
  const fav = page.locator(".card .fav").first();
  await fav.scrollIntoViewIfNeeded();
  await fav.click();
  const contador = salvos.locator("[data-contador-salvos]");
  await expect(contador).toBeVisible();
  await expect(contador.locator("[aria-hidden=true]")).toHaveText("1");
  await expect(contador.locator(".so-leitor")).toHaveText("1 salvo");
  await expect(salvos).toHaveAccessibleName(/1 salvo/);
});

test("o tema salvo como escuro é aplicado antes de pintar", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("achadao:tema", "escuro"));
  // Atrasa CSS e JS do bundle: se o tema dependesse deles (ou do load), o atributo chegaria tarde.
  await page.route("**/_astro/*", async (rota) => {
    await new Promise((r) => setTimeout(r, 1500));
    await rota.continue();
  });
  await page.goto("/cupons", { waitUntil: "commit" });
  await page.waitForFunction(() => document.documentElement.dataset["tema"] === "escuro");
  const carregou = await page.evaluate(() => performance.getEntriesByType("navigation").some((n) => (n as PerformanceNavigationTiming).loadEventEnd > 0));
  expect(carregou).toBe(false);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
});

test("rodapé tem Navegue, Sobre, Transparência e a linha do ©", async ({ page }) => {
  await page.goto("/");
  const rodape = page.locator("footer.rodape");
  const navegue = rodape.getByRole("navigation", { name: "Navegue" });
  for (const r of ["Início", "Categorias", "Cupons", "Salvos"]) await expect(navegue.getByRole("link", { name: r })).toBeVisible();
  const sobre = rodape.getByRole("navigation", { name: "Sobre" });
  for (const r of ["Como funciona", "Privacidade", "Termos"]) await expect(sobre.getByRole("link", { name: r })).toBeVisible();
  await expect(rodape.locator(".transparencia")).toContainText("a comissão nunca muda qual oferta aparece primeiro");
  await expect(rodape.locator(".transparencia")).toContainText("Transparência");
  await expect(rodape).toContainText("© 2026 Achadão");
  await expect(rodape).toContainText("Preço e estoque podem mudar a qualquer momento. Confira sempre na loja.");
});

test("a 1920px o conteúdo usa até 120rem", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  const largura = (await page.locator("main .contido").first().boundingBox())?.width ?? 0;
  expect(largura).toBeGreaterThanOrEqual(1800);
  expect(largura).toBeLessThanOrEqual(1920);
});

test("a 2560px a página fica numa coluna de até 120rem, centralizada, com bordas laterais finas", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await page.goto("/");
  const coluna = await page.locator("body").boundingBox();
  expect(coluna?.width ?? 9999).toBeLessThanOrEqual(1920);
  expect(coluna?.width ?? 0).toBeGreaterThan(1800);
  expect(Math.abs((coluna?.x ?? 0) - (2560 - (coluna?.x ?? 0) - (coluna?.width ?? 0)))).toBeLessThanOrEqual(2);
  await expect(page.locator("body")).toHaveCSS("border-left-width", "1px");
  await expect(page.locator("body")).toHaveCSS("border-right-width", "1px");
  for (const alvo of ["header.topo", "main", "footer.rodape"]) {
    const c = await page.locator(alvo).boundingBox();
    expect((c?.x ?? -1) + (c?.width ?? 9999)).toBeLessThanOrEqual((coluna?.x ?? 0) + (coluna?.width ?? 0));
    expect(c?.x ?? -1).toBeGreaterThanOrEqual(coluna?.x ?? 9999);
  }
});
