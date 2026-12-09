import { expect, test, type Page } from "@playwright/test";

const FAVORITOS = "achadao:favoritos";

test.describe("link Pular para o conteúdo", () => {
  for (const [nome, largura] of [["celular", 390], ["PC", 1280]] as const) {
    test(`${nome}: sem o aviso de demonstração, o link focado é o elemento do topo no seu centro`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto("/");
      await page.locator("[data-demonstracao]").evaluate((el) => el.remove());
      await page.keyboard.press("Tab");
      const pular = page.locator(".pular");
      await expect(pular).toBeFocused();
      const noTopo = await pular.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return e === el || el.contains(e);
      });
      expect(noTopo).toBe(true);
    });
  }
});

test("PC: Shift+Tab de trás para frente em Todas as ofertas nunca deixa o foco atrás da barra de filtros", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const barra = page.locator("[data-barra]");
  await expect(barra).toBeVisible();
  await page.locator("[data-lista] .card .titulo a").last().focus();
  let verificados = 0;
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Shift+Tab");
    const r = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement;
      const b = document.querySelector("[data-barra]")!.getBoundingClientRect();
      return { dentro: !!a.closest("[data-lista]"), topo: a.getBoundingClientRect().top, fundoBarra: b.bottom };
    });
    if (!r.dentro) break;
    expect(r.topo).toBeGreaterThanOrEqual(r.fundoBarra - 0.5);
    verificados++;
  }
  expect(verificados).toBeGreaterThan(5);
});

test("[data-limpar] fora da barra e da gaveta de filtros não limpa os filtros", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.locator('input[name="freteGratis"]').check();
  await page.evaluate(() => {
    const b = document.createElement("button");
    b.type = "button";
    b.id = "intruso";
    b.setAttribute("data-limpar", "");
    b.textContent = "intruso";
    document.querySelector("main")!.prepend(b);
  });
  await page.locator("#intruso").click();
  await expect(page.locator('input[name="freteGratis"]')).toBeChecked();
});

test("/salvos e /mais pedem noindex", async ({ page }) => {
  for (const rota of ["/salvos", "/mais"]) {
    await page.goto(rota);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
});

test("/busca e /categoria têm um h2 antes dos cards (h1, h2, h3)", async ({ page }) => {
  await page.goto("/busca?q=mouse");
  await page.locator("[data-busca-lista] .card").first().waitFor();
  expect(await page.locator("main h2").first().textContent()).toBe("Resultados");
  await page.goto("/categoria/eletronicos");
  expect(await page.locator("main h2").first().textContent()).toBe("Ofertas");
});

test("a busca informa aria-expanded e aria-controls do painel de sugestões", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("form[data-busca][data-pronta]")).toHaveCount(1);
  const campo = page.locator("#q");
  await expect(campo).toHaveAttribute("aria-controls", "busca-sugestoes");
  await expect(campo).toHaveAttribute("aria-expanded", "false");
  await campo.focus();
  await expect(page.locator("#busca-sugestoes")).toBeVisible();
  await expect(campo).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(campo).toHaveAttribute("aria-expanded", "false");
});

async function slugs(page: Page): Promise<string[]> {
  await page.goto("/");
  return page.locator("[data-lista] .card .titulo a").evaluateAll((as) => as.slice(0, 2).map((a) => (a.getAttribute("href") ?? "").replace("/oferta/", "")));
}

test("/salvos: tirar o salvo de dentro da ficha redesenha o card; fechar leva o foco ao título", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const [a, b] = await slugs(page);
  await page.addInitScript(([c, x, y]) => { localStorage.setItem(c as string, JSON.stringify([x, y])); localStorage.setItem("achadao:dica-segurar", "1"); }, [FAVORITOS, a, b]);
  await page.goto("/salvos");
  await expect(page.locator("html[data-ficha-pronta]")).toHaveCount(1);
  await expect(page.locator("[data-salvos-lista] .card")).toHaveCount(2);
  await page.locator("[data-salvos-lista] .card .titulo a").first().click();
  const ficha = page.locator("dialog[data-ficha-dialogo]");
  await expect(ficha).toBeVisible();
  await ficha.locator("button[data-favorito]").first().click(); // tira dos salvos: a lista é redesenhada
  await expect(page.locator("[data-salvos-lista] .card")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(ficha).not.toBeVisible();
  await expect(page.locator("[data-salvos-titulo]")).toBeFocused();
});

test.describe("ficha: feedback enquanto carrega", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  async function abrir(page: Page, atraso: number): Promise<void> {
    await page.addInitScript(() => localStorage.setItem("achadao:dica-segurar", "1"));
    await page.route("**/oferta/*", async (rota) => {
      if (rota.request().headers()["accept"] === "text/html") await new Promise((r) => setTimeout(r, atraso));
      await rota.continue();
    });
    await page.goto("/");
    await expect(page.locator("html[data-ficha-pronta]")).toHaveCount(1);
  }

  test("com 1,5 s de atraso o link fica aria-busy e volta ao normal quando a ficha abre", async ({ page }) => {
    await abrir(page, 1500);
    const link = page.locator("[data-lista] .card .titulo a").first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(link).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("dialog[data-ficha-dialogo]")).toBeVisible({ timeout: 4000 });
    await expect(link).not.toHaveAttribute("aria-busy", "true");
  });

  test("com 4 s de atraso desiste da ficha e abre a página da oferta", async ({ page }) => {
    await abrir(page, 4000);
    const link = page.locator("[data-lista] .card .titulo a").first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(link).toHaveAttribute("aria-busy", "true");
    await expect(page).toHaveURL(/\/oferta\/[^/]+\/?$/, { timeout: 6000 });
    await expect(page.locator("dialog[data-ficha-dialogo]")).not.toBeVisible();
  });
});
