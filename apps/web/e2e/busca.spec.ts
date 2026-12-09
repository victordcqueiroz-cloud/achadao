import { expect, test, type Page } from "@playwright/test";

const form = (page: Page) => page.locator("form[data-busca]");
const campo = (page: Page) => page.getByRole("searchbox", { name: "Buscar ofertas" });
const painel = (page: Page) => page.locator("[data-sugestoes]");

async function abrir(page: Page, url = "/"): Promise<void> {
  await page.goto(url);
  await expect(form(page)).toHaveAttribute("data-pronta", "");
}

test("focar a busca mostra Buscas recentes (depois de uma busca) e Em alta", async ({ page }) => {
  await abrir(page);
  await campo(page).fill("mouse");
  await campo(page).press("Enter");
  await expect(page).toHaveURL(/\/busca\?q=mouse/);
  await expect(form(page)).toHaveAttribute("data-pronta", "");
  await campo(page).fill("");
  await campo(page).focus();
  await expect(painel(page)).toBeVisible();
  await expect(painel(page).getByRole("heading", { name: "Buscas recentes" })).toBeVisible();
  await expect(painel(page).getByRole("link", { name: "mouse", exact: true })).toBeVisible();
  await expect(painel(page).getByRole("heading", { name: "Em alta" })).toBeVisible();
  await expect(painel(page).locator(".sug-chip")).toHaveCount(5);
  await painel(page).getByRole("button", { name: "Limpar" }).click();
  await expect(painel(page).getByRole("heading", { name: "Buscas recentes" })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("achadao:recentes"))).toBe("[]");
});

test("sem busca antes, só aparece Em alta", async ({ page }) => {
  await abrir(page);
  await campo(page).focus();
  await expect(painel(page).getByRole("heading", { name: "Em alta" })).toBeVisible();
  await expect(painel(page).getByRole("heading", { name: "Buscas recentes" })).toHaveCount(0);
});

test('digitar "mou" mostra a linha de categoria, até 6 ofertas com <mark> e "Ver todos para"', async ({ page }) => {
  await abrir(page);
  await campo(page).fill("mou");
  await expect(painel(page).locator("a[href^='/categoria/']").first()).toContainText('"mou" em');
  const ofertas = painel(page).locator("a[href^='/oferta/']");
  await expect(ofertas.first()).toBeVisible();
  expect(await ofertas.count()).toBeLessThanOrEqual(6);
  await expect(ofertas.first().locator("mark")).toHaveText(/mou/i);
  await expect(ofertas.first()).toContainText("R$");
  await expect(painel(page).getByRole("link", { name: /Ver todos para "mou"/ })).toBeVisible();
});

test("Esc fecha o painel e clicar fora fecha", async ({ page }) => {
  await abrir(page);
  await campo(page).focus();
  await expect(painel(page)).toBeVisible();
  await campo(page).press("Escape");
  await expect(painel(page)).toBeHidden();
  await campo(page).fill("mou");
  await expect(painel(page)).toBeVisible();
  await page.locator("main").click({ position: { x: 5, y: 300 } });
  await expect(painel(page)).toBeHidden();
});

test('enviar abre /busca?q=mouse com cards e o título "Resultados para "mouse""', async ({ page }) => {
  await abrir(page);
  await campo(page).fill("mouse");
  await form(page).getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/\/busca\?q=mouse$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText('Resultados para "mouse"');
  await expect(campo(page)).toHaveValue("mouse");
  const cards = page.locator("[data-busca-lista] .card");
  await expect(cards.first()).toBeVisible();
  await expect(cards.first().locator(".titulo a")).toHaveAttribute("href", /^\/oferta\//);
  await expect(cards.first().locator(".selo")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("/busca?q=<script>alert(1)</script> mostra o texto como texto", async ({ page }) => {
  const dialogos: string[] = [];
  page.on("dialog", (d) => {
    dialogos.push(d.message());
    void d.dismiss();
  });
  await abrir(page, "/busca?q=" + encodeURIComponent("<script>alert(1)</script>"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("<script>alert(1)</script>");
  await expect(page.locator("[data-busca-vazio-texto]")).toContainText("<script>alert(1)</script>");
  await expect(campo(page)).toHaveValue("<script>alert(1)</script>");
  expect(await page.locator("main script").count()).toBe(0);
  expect(dialogos).toEqual([]);
});

test('/busca sem resultado mostra "Nenhuma oferta para" e o link Ver categorias', async ({ page }) => {
  await abrir(page, "/busca?q=zzzxqj");
  await expect(page.locator("[data-busca-vazio]")).toContainText('Nenhuma oferta para "zzzxqj"');
  await page.getByRole("link", { name: "Ver categorias" }).click();
  await expect(page).toHaveURL(/\/categorias$/);
});

test("/busca sem JavaScript avisa e linka as categorias", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/busca?q=mouse");
  const aviso = await page.locator("main noscript").evaluate((n) => n.textContent ?? "");
  expect(aviso).toContain("A busca precisa de JavaScript");
  expect(await page.locator('main noscript a[href="/categorias"]').count()).toBe(1);
  await ctx.close();
});

test("no PC o painel abre logo abaixo do campo, com a mesma largura (±2px)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await campo(page).fill("mou");
  await expect(painel(page)).toBeVisible();
  const f = (await form(page).boundingBox())!;
  const p = (await painel(page).boundingBox())!;
  expect(Math.abs(p.width - f.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(p.x - f.x)).toBeLessThanOrEqual(2);
  expect(p.y).toBeGreaterThanOrEqual(f.y + f.height);
  expect(p.y - (f.y + f.height)).toBeLessThanOrEqual(12);
});

test("no celular o painel ocupa a largura toda, abaixo do cabeçalho", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await abrir(page);
  await campo(page).focus();
  await expect(painel(page)).toBeVisible();
  await page.waitForTimeout(350); // fim da animação de entrada
  const p = (await painel(page).boundingBox())!;
  const topo = (await page.locator("header.topo").boundingBox())!;
  expect(p.x).toBeLessThanOrEqual(1);
  // Largura útil: o html reserva a barra de rolagem (scrollbar-gutter stable; no Chromium sem cabeça ela tem 15px).
  // documentElement.clientWidth não desconta esse espaço reservado; o body (sem margem) tem a largura útil.
  const largura = await page.evaluate(() => document.body.clientWidth);
  expect(p.width).toBeGreaterThanOrEqual(largura - 2);
  expect(p.y).toBeGreaterThanOrEqual(topo.y + topo.height - 2);
});

test("favoritar um card da página /busca funciona", async ({ page }) => {
  await abrir(page, "/busca?q=mouse");
  const botao = page.locator("[data-busca-lista] button[data-favorito]").first();
  await expect(botao).toBeVisible();
  await expect(botao).toHaveAttribute("aria-pressed", "false");
  const slug = await botao.getAttribute("data-favorito");
  await botao.click();
  await expect(botao).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("achadao:favoritos") ?? "[]") as string[])).toContain(slug);
  await page.reload();
  await expect(page.locator(`[data-busca-lista] button[data-favorito="${slug}"]`)).toHaveAttribute("aria-pressed", "true");
});

test("localStorage bloqueado não quebra a busca", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("bloqueado");
    };
  });
  await abrir(page);
  await campo(page).fill("mouse");
  await campo(page).press("Enter");
  await expect(page.locator("[data-busca-lista] .card").first()).toBeVisible();
});

test("Esc com o foco dentro do painel fecha e devolve o foco ao campo, sem reabrir", async ({ page }) => {
  await abrir(page);
  await campo(page).fill("mou");
  await expect(painel(page).locator("a[href^='/oferta/']").first()).toBeVisible();
  await campo(page).press("ArrowDown");
  await expect(painel(page).locator("a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(painel(page)).toBeHidden();
  await expect(campo(page)).toBeFocused();
  await page.waitForTimeout(200);
  await expect(painel(page)).toBeHidden();
});

test("Tab para fora do último item do painel fecha o painel", async ({ page }) => {
  await abrir(page);
  await campo(page).fill("mou");
  await expect(painel(page).locator("a").last()).toBeVisible();
  await painel(page).locator("a").last().focus();
  await page.keyboard.press("Tab");
  await expect(painel(page)).toBeHidden();
});

const itemInflado = {
  slug: "fone-inflado",
  titulo: "Fone Inflado",
  categoria: "Áudio",
  categoriaSlug: "audio",
  loja: "Loja",
  preco: 100,
  imagem: null,
  frete: 0,
  disponivel: true,
  seloCurto: "“De” inflado · real −4%",
  seloTexto: "Preço “de” inflado: desconto real de 4%",
  seloVariante: "maquiado",
  precoDe: 189,
};

test("card da /busca mostra a frase completa do selo e \"A loja anuncia de\" para preço \"de\" inflado", async ({ page }) => {
  await page.route("**/busca.json", (r) => r.fulfill({ json: [itemInflado] }));
  await abrir(page, "/busca?q=fone");
  const card = page.locator("[data-busca-lista] .card");
  await expect(card).toHaveCount(1);
  await expect(card.locator(".selo .so-leitor")).toHaveText("Preço “de” inflado: desconto real de 4%");
  await expect(card.locator(".selo-curto")).toHaveAttribute("aria-hidden", "true");
  await expect(card.locator(".anuncio")).toContainText("A loja anuncia de");
  await expect(card.locator(".anuncio s")).toContainText("189,00");
});

test("falha de rede no /busca.json mostra erro com tentar de novo, e o painel tenta outra vez depois", async ({ page }) => {
  let falhar = true;
  await page.route("**/busca.json", (r) => (falhar ? r.abort() : r.continue()));
  await abrir(page, "/busca?q=mouse");
  await expect(page.locator("[data-busca-vazio-texto]")).toHaveText("Não foi possível carregar as ofertas agora. Tente de novo.");
  await expect(page.getByRole("link", { name: "Tentar de novo" })).toHaveAttribute("href", /\/busca\?q=mouse$/);
  await expect(page.getByText("Nenhuma oferta para")).toHaveCount(0);
  // Sem rede: o painel não mostra caixa vazia; com a rede de volta, a próxima abertura carrega.
  await campo(page).fill("mou");
  await page.waitForTimeout(200);
  await expect(painel(page)).toBeHidden();
  falhar = false;
  await campo(page).fill("mouse");
  await expect(painel(page).locator("a[href^='/oferta/']").first()).toBeVisible();
});
