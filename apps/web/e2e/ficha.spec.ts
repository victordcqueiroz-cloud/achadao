import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const snapshot = JSON.parse(readFileSync(new URL("../src/dados/snapshot.json", import.meta.url), "utf8")) as {
  ofertas: { slug: string; titulo: string; disponivel: boolean; preco: number; historico: unknown[]; selo: { descontoReal: number | null; precoTipico: number | null } }[];
};
const comEconomia = snapshot.ofertas.find((o) => o.disponivel && (o.selo.descontoReal ?? 0) > 0 && (o.selo.precoTipico ?? 0) > o.preco)!;
const semEconomia = snapshot.ofertas.find((o) => o.disponivel && !((o.selo.descontoReal ?? 0) > 0))!;

const ficha = (page: Page) => page.locator("dialog[data-ficha-dialogo]");
const linkDoCard = (page: Page, slug: string) => page.locator(`[data-lista] .card a[href="/oferta/${slug}"]`);
const primeiroLink = (page: Page) => page.locator("[data-lista] .card .titulo a").first();

/** Abre a home pronta para a ficha (o script liga e marca o html). */
async function abrirHome(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("achadao:dica-segurar", "1"));
  await page.goto("/");
  await expect(page.locator("html[data-ficha-pronta]")).toHaveCount(1);
}

async function abrirFicha(page: Page, slug = comEconomia.slug): Promise<void> {
  const link = linkDoCard(page, slug);
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(ficha(page)).toBeVisible();
  await expect(ficha(page).locator("[data-ficha]")).toHaveCount(1);
}

test("clicar no título de um card na home abre a ficha sem sair da página: URL vira /oferta/slug, a ficha tem o título, preço, gráfico e \"Ver na loja\"", async ({ page }) => {
  await abrirHome(page);
  await page.evaluate(() => ((window as unknown as { marca: number }).marca = 42));
  await abrirFicha(page);
  await expect(page).toHaveURL(new RegExp(`/oferta/${comEconomia.slug}$`));
  // Mesma página: a marca deixada no window continua lá.
  expect(await page.evaluate(() => (window as unknown as { marca?: number }).marca)).toBe(42);
  const f = ficha(page);
  await expect(f).toHaveAttribute("aria-labelledby", "ficha-titulo");
  await expect(f.locator("#ficha-titulo")).toHaveText(comEconomia.titulo);
  await expect(f.locator(".etiqueta .preco")).toContainText("R$");
  await expect(f.locator("figure.grafico svg")).toBeVisible();
  // Um título só para o gráfico, com o texto da spec, como h2 ligado à seção.
  await expect(f.getByText(/^Preço (por dia \(R\$\) )?nos últimos 60 dias$/)).toHaveCount(1);
  await expect(f.getByRole("heading", { level: 2, name: "Preço por dia (R$) nos últimos 60 dias" })).toHaveId("h-historico");
  await expect(f.locator("section.historico")).toHaveAttribute("aria-labelledby", "h-historico");
  await expect(f.getByRole("link", { name: /^Ver oferta (na|no) / })).toBeVisible();
  await expect(f.getByRole("link", { name: "Abrir página da oferta" })).toHaveAttribute("href", `/oferta/${comEconomia.slug}`);
});

test("o destaque da home também abre a ficha", async ({ page }) => {
  await abrirHome(page);
  const destaque = page.locator(".destaque a[href^='/oferta/']");
  const href = (await destaque.getAttribute("href")) ?? "";
  await destaque.click();
  await expect(ficha(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test("Voltar do navegador fecha a ficha e a URL volta para /", async ({ page }) => {
  await abrirHome(page);
  await abrirFicha(page);
  await page.goBack();
  await expect(ficha(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("body")).not.toHaveClass(/gaveta-aberta/);
});

test("fechar no × volta a URL para / (uma entrada de histórico só)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("achadao:dica-segurar", "1"));
  await page.goto("/cupons");
  await page.goto("/");
  await expect(page.locator("html[data-ficha-pronta]")).toHaveCount(1);
  // Duas fichas seguidas, cada uma fechada de um jeito: o histórico não acumula entradas soltas.
  await abrirFicha(page);
  await ficha(page).getByRole("button", { name: "Fechar" }).click();
  await expect(ficha(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await abrirFicha(page, semEconomia.slug);
  await page.keyboard.press("Escape");
  await expect(ficha(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  // O foco volta para o link que abriu.
  await expect(linkDoCard(page, semEconomia.slug)).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/cupons$/);
  await expect(ficha(page)).toHaveCount(1); // a página de cupons também tem o dialog (vazio e fechado)
  await expect(ficha(page)).toBeHidden();
});

test("clicar no fundo fecha a ficha e volta a URL", async ({ page }) => {
  await abrirHome(page);
  await abrirFicha(page);
  await page.mouse.click(5, 5);
  await expect(ficha(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
});

test("Ctrl+clique (ou clique do meio) abre a página normal", async ({ page, context }) => {
  await abrirHome(page);
  const link = primeiroLink(page);
  await link.scrollIntoViewIfNeeded();
  const [aba] = await Promise.all([context.waitForEvent("page"), link.click({ modifiers: ["ControlOrMeta"] })]);
  await aba!.waitForLoadState();
  expect(aba!.url()).toMatch(/\/oferta\//);
  await expect(ficha(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  const [aba2] = await Promise.all([context.waitForEvent("page"), link.click({ button: "middle" })]);
  await aba2!.waitForLoadState();
  await expect(ficha(page)).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
});

test("recarregar em /oferta/slug mostra a página completa", async ({ page }) => {
  await abrirHome(page);
  await abrirFicha(page);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(comEconomia.titulo);
  await expect(page.getByRole("link", { name: "Voltar para as ofertas" })).toBeVisible();
  await expect(ficha(page)).toBeHidden();
});

test("se o fetch falhar, navega para a página", async ({ page }) => {
  await abrirHome(page);
  let abortou = false;
  await page.route("**/oferta/**", async (rota) => {
    if (rota.request().resourceType() === "fetch" && !abortou) {
      abortou = true;
      return rota.abort();
    }
    return rota.continue();
  });
  await linkDoCard(page, comEconomia.slug).click();
  await expect(page.getByRole("link", { name: "Voltar para as ofertas" })).toBeVisible();
  expect(abortou).toBe(true);
  await expect(page).toHaveURL(new RegExp(`/oferta/${comEconomia.slug}/?$`));
});

test("a ficha registra em Vistos", async ({ page }) => {
  await abrirHome(page);
  await abrirFicha(page);
  const vistos = await page.evaluate(() => JSON.parse(localStorage.getItem("achadao:vistos") ?? "[]") as string[]);
  expect(vistos[0]).toBe(comEconomia.slug);
});

test('a ficha mostra "Você economiza" quando há desconto real', async ({ page }) => {
  await abrirHome(page);
  await abrirFicha(page);
  await expect(ficha(page).locator(".economia")).toContainText(/^Você economiza R\$\s?[\d.,]+ em relação ao preço típico$/);
  await ficha(page).getByRole("button", { name: "Fechar" }).click();
  await expect(ficha(page)).toBeHidden();
  await abrirFicha(page, semEconomia.slug);
  await expect(ficha(page).getByText("Você economiza")).toHaveCount(0);
});

test("o botão Compartilhar existe; sem navigator.share é um link para wa.me", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", { value: undefined, configurable: true });
  });
  await abrirHome(page);
  await abrirFicha(page);
  const comp = ficha(page).getByRole("link", { name: "Compartilhar oferta" });
  await expect(comp).toBeVisible();
  const href = (await comp.getAttribute("href")) ?? "";
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  expect(decodeURIComponent(href.slice("https://wa.me/?text=".length))).toMatch(new RegExp(`/oferta/${comEconomia.slug}$`));
  await expect(comp).toHaveAttribute("target", "_blank");
  await expect(comp).toHaveAttribute("rel", "noopener");
});

test("com navigator.share, Compartilhar usa o compartilhamento do aparelho", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { compartilhado?: unknown };
    Object.defineProperty(Navigator.prototype, "share", {
      value: (dados: unknown) => {
        w.compartilhado = dados;
        return Promise.resolve();
      },
      configurable: true,
    });
  });
  await abrirHome(page);
  await abrirFicha(page);
  await ficha(page).getByRole("link", { name: "Compartilhar oferta" }).click();
  const dados = (await page.evaluate(() => (window as unknown as { compartilhado?: { title: string; url: string } }).compartilhado))!;
  expect(dados.title).toBe(comEconomia.titulo);
  expect(dados.url).toMatch(new RegExp(`/oferta/${comEconomia.slug}$`));
  expect(page.context().pages()).toHaveLength(1); // não abriu o WhatsApp
});

test.describe("a 1280px", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("a ficha é uma janela centralizada com foto à esquerda", async ({ page }) => {
    await abrirHome(page);
    await abrirFicha(page);
    await page.waitForTimeout(450); // fim da animação de entrada
    const caixa = (await ficha(page).boundingBox())!;
    // Centro da área útil: o html reserva o espaço da barra de rolagem (scrollbar-gutter stable), e o body não o inclui.
    const largura = await page.evaluate(() => document.body.clientWidth);
    expect(Math.abs(caixa.x + caixa.width / 2 - largura / 2)).toBeLessThan(4);
    expect(Math.abs(caixa.y + caixa.height / 2 - 450)).toBeLessThan(4);
    const foto = (await ficha(page).locator("[data-ficha] .foto").boundingBox())!;
    const titulo = (await ficha(page).locator("#ficha-titulo").boundingBox())!;
    expect(foto.x + foto.width).toBeLessThanOrEqual(titulo.x);
    expect(foto.y).toBeLessThan(titulo.y + titulo.height);
  });
});

test.describe("a 390px", () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });
  test("a ficha é gaveta que sobe de baixo", async ({ page }) => {
    await abrirHome(page);
    await abrirFicha(page);
    await page.waitForTimeout(450);
    const caixa = (await ficha(page).boundingBox())!;
    expect(Math.round(caixa.y + caixa.height)).toBe(800);
    expect(caixa.width).toBe(await page.evaluate(() => document.body.clientWidth));
    await expect(ficha(page).locator("[data-alca]")).toBeVisible();
    const foto = (await ficha(page).locator("[data-ficha] .foto").boundingBox())!;
    const titulo = (await ficha(page).locator("#ficha-titulo").boundingBox())!;
    expect(foto.y + foto.height).toBeLessThanOrEqual(titulo.y);
  });

  test("a página da oferta tem barra fixa com preço e botão da loja", async ({ page }) => {
    await page.goto(`/oferta/${comEconomia.slug}`);
    const barra = page.locator("[data-barra-compra]");
    await expect(barra).toBeVisible();
    await expect(barra).toHaveCSS("position", "fixed");
    await expect(barra).toContainText("R$");
    await expect(barra.getByRole("link", { name: /^Ver oferta (na|no) / })).toBeVisible();
    // Fica acima da barra de navegação e continua lá depois de rolar.
    const nav = (await page.getByRole("navigation", { name: "Principal" }).boundingBox())!;
    const antes = (await barra.boundingBox())!;
    expect(antes.y + antes.height).toBeLessThanOrEqual(nav.y + 1);
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(200);
    const depois = (await barra.boundingBox())!;
    expect(depois.y).toBeCloseTo(antes.y, 0);
    // O fim da página não fica escondido atrás da barra.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const fim = (await page.locator(".base-rodape").boundingBox())!;
    expect(fim.y + fim.height).toBeLessThanOrEqual(antes.y + 1);
  });

  test("na página da oferta, o aviso de favoritar fica acima da barra de compra", async ({ page }) => {
    await page.goto(`/oferta/${comEconomia.slug}`);
    await page.locator("[data-ficha] button[data-favorito]").click();
    const aviso = page.locator(".aviso-flutuante");
    await expect(aviso).toContainText("Salvo em Salvos");
    await page.waitForTimeout(450); // fim da animação de entrada
    const a = (await aviso.boundingBox())!;
    const barra = (await page.locator("[data-barra-compra]").boundingBox())!;
    expect(a.y + a.height).toBeLessThanOrEqual(barra.y);
  });

  test("o balão do gráfico funciona dentro da ficha", async ({ page }) => {
    await abrirHome(page);
    await abrirFicha(page);
    const svg = ficha(page).locator("figure.grafico svg");
    await svg.scrollIntoViewIfNeeded();
    const c = (await svg.boundingBox())!;
    await page.touchscreen.tap(c.x + c.width * 0.5, c.y + c.height * 0.4);
    const balao = svg.locator("[data-balao]");
    await expect(balao).toHaveAttribute("visibility", "visible");
    await expect(balao.locator("text")).toHaveText(/^\d{1,2} [a-z]{3} · R\$ /);
    await expect(ficha(page).getByText("Toque ou passe o mouse no gráfico para ver cada dia")).toBeVisible();
  });

  test("favoritar dentro da ficha mostra o aviso por cima da ficha, e o Desfazer funciona", async ({ page }) => {
    await abrirHome(page);
    await abrirFicha(page);
    await ficha(page).locator("button[data-favorito]").click();
    const aviso = page.locator(".aviso-flutuante");
    await expect(aviso).toContainText("Salvo em Salvos");
    await expect(aviso).toBeVisible();
    // Visível de verdade: o elemento no ponto do meio do aviso é o próprio aviso (não o fundo da ficha).
    const desfazer = aviso.getByRole("button", { name: "Desfazer" });
    const b = (await desfazer.boundingBox())!;
    const noPonto = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest(".aviso-flutuante") !== null, [b.x + b.width / 2, b.y + b.height / 2]);
    expect(noPonto).toBe(true);
    await desfazer.click();
    await expect(ficha(page)).toBeVisible(); // clicar no aviso não fecha a ficha
    const salvos = await page.evaluate(() => JSON.parse(localStorage.getItem("achadao:favoritos") ?? "[]") as string[]);
    expect(salvos).not.toContain(comEconomia.slug);
    await expect(ficha(page).locator("button[data-favorito]")).toHaveAttribute("aria-pressed", "false");
  });
});

test("abrir e fechar a ficha várias vezes não acumula ouvintes de pointerdown no document (gráfico)", async ({ page }) => {
  await abrirHome(page);
  const cdp = await page.context().newCDPSession(page);
  const contar = async (): Promise<number> => {
    const { result } = await cdp.send("Runtime.evaluate", { expression: "document" });
    const { listeners } = await cdp.send("DOMDebugger.getEventListeners", { objectId: result.objectId! });
    return listeners.filter((l) => l.type === "pointerdown").length;
  };
  const abrirEFechar = async (): Promise<void> => {
    await abrirFicha(page);
    await ficha(page).getByRole("button", { name: "Fechar" }).click();
    await expect(ficha(page)).toBeHidden();
  };
  await abrirEFechar();
  const depoisDaPrimeira = await contar();
  await abrirEFechar();
  await abrirEFechar();
  await abrirEFechar();
  expect(await contar()).toBe(depoisDaPrimeira);
});

test("sem JavaScript, o card navega para a página da oferta", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.locator(`[data-lista] .card a[href="/oferta/${comEconomia.slug}"]`).click();
  await expect(page.getByRole("link", { name: "Voltar para as ofertas" })).toBeVisible();
  await ctx.close();
});
