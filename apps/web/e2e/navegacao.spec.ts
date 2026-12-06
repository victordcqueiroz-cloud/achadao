import { expect, test } from "@playwright/test";

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a página inicial lista ofertas e os links funcionam", async ({ page }) => {
    await page.goto("/");
    const links = page.locator("[data-lista] h3 a");
    expect(await links.count()).toBeGreaterThan(0);
    const alvo = await links.first().getAttribute("href");
    await links.first().click();
    await expect(page).toHaveURL(new RegExp(`${alvo}$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("a faixa de quedas fica parada, com os links", async ({ page }) => {
    await page.goto("/");
    const trilho = page.locator("[data-faixa] .trilho");
    await expect(trilho).toHaveCSS("animation-name", "none");
    await expect(page.locator("[data-faixa] [data-pausar]")).toBeHidden();
    expect(await page.locator("[data-faixa] .lista:not(.copia) a").count()).toBeGreaterThan(0);
  });

  test("páginas informativas abrem", async ({ page }) => {
    for (const rota of ["/como-funciona", "/privacidade", "/termos", "/cupons"]) {
      const r = await page.goto(rota);
      expect(r?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });
});

test.describe("faixa de quedas", () => {
  test("pausa ao receber foco e pelo botão Pausar", async ({ page }) => {
    await page.goto("/");
    const trilho = page.locator("[data-faixa] .trilho");
    await expect(trilho).toHaveCSS("animation-play-state", "running");

    await page.locator("[data-faixa] .lista:not(.copia) a").first().focus();
    await expect(trilho).toHaveCSS("animation-play-state", "paused");

    await page.locator("main").click({ position: { x: 5, y: 5 } });
    await page.mouse.move(0, 400);
    await expect(trilho).toHaveCSS("animation-play-state", "running");

    const botao = page.getByRole("button", { name: "Pausar" });
    await botao.click();
    await page.mouse.move(0, 400);
    await expect(page.getByRole("button", { name: "Continuar" })).toHaveAttribute("aria-pressed", "true");
    await expect(trilho).toHaveCSS("animation-play-state", "paused");

    await page.getByRole("button", { name: "Continuar" }).click();
    await page.mouse.move(0, 400);
    await expect(page.getByRole("button", { name: "Pausar" })).toHaveAttribute("aria-pressed", "false");
    await page.locator("main").click({ position: { x: 5, y: 5 } });
    await expect(trilho).toHaveCSS("animation-play-state", "running");
  });

  test("a cópia para loop é aria-hidden e fora da ordem de tabulação", async ({ page }) => {
    await page.goto("/");
    const copia = page.locator("[data-faixa] .lista.copia");
    await expect(copia).toHaveAttribute("aria-hidden", "true");
    const links = copia.locator("a");
    const n = await links.count();
    for (let i = 0; i < n; i++) await expect(links.nth(i)).toHaveAttribute("tabindex", "-1");
  });

  test.describe("movimento reduzido", () => {
    test.use({ reducedMotion: "reduce" });
    test("não tem animação e vira lista rolável", async ({ page }) => {
      await page.goto("/");
      const trilho = page.locator("[data-faixa] .trilho");
      await expect(trilho).toHaveCSS("animation-name", "none");
      await expect(page.locator("[data-faixa] .janela")).toHaveCSS("overflow-x", "auto");
      await expect(page.locator("[data-faixa] .lista.copia")).toBeHidden();
    });
  });
});

test.describe("filtros, busca e favoritos", () => {
  test("favoritar, recarregar e continuar favoritado", async ({ page }) => {
    await page.goto("/");
    const botao = page.locator("[data-lista] button[data-favorito]").first();
    await expect(botao).toHaveAttribute("aria-pressed", "false");
    await botao.click();
    await expect(botao).toHaveAttribute("aria-pressed", "true");
    const slug = await botao.getAttribute("data-favorito");
    await page.reload();
    await expect(page.locator(`button[data-favorito="${slug}"]`)).toHaveAttribute("aria-pressed", "true");

    await page.getByLabel("Só favoritos").check();
    await expect(page.locator("[data-lista] > li:not([hidden])")).toHaveCount(1);
  });

  test("filtro de frete grátis e ordenação mudam a lista", async ({ page }) => {
    await page.goto("/");
    const visiveis = page.locator("[data-lista] > li:not([hidden])");
    const antes = await visiveis.count();
    await page.getByLabel("Frete grátis").check();
    const depois = await visiveis.count();
    expect(depois).toBeLessThanOrEqual(antes);
    for (const li of await visiveis.all()) await expect(li).toHaveAttribute("data-frete", "0");

    await page.getByLabel("Ordenar por").selectOption("menor");
    const precos = await visiveis.evaluateAll((els) =>
      els.map((e) => Number((e as HTMLElement).dataset["preco"]) + Number((e as HTMLElement).dataset["frete"])),
    );
    const disp = await visiveis.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset["disponivel"] === "true"));
    const disponiveis = precos.filter((_, i) => disp[i]);
    expect(disponiveis).toEqual([...disponiveis].sort((a, b) => a - b));
  });

  test("a busca só baixa o índice ao focar o campo e mostra resultados", async ({ page }) => {
    const pedidos: string[] = [];
    page.on("request", (r) => pedidos.push(r.url()));
    await page.goto("/");
    expect(pedidos.some((u) => u.endsWith("/busca.json"))).toBe(false);
    const campo = page.getByRole("searchbox", { name: "Buscar ofertas" });
    await campo.focus();
    await expect.poll(() => pedidos.some((u) => u.endsWith("/busca.json"))).toBe(true);
    await campo.fill("a");
    await expect(page.locator("[data-resultados] a").first()).toBeVisible();
  });
});

test("nenhuma página de lista tem script ou estilo inline (CSP)", async ({ page }) => {
  for (const rota of ["/", "/categoria/eletronicos", "/cupons"]) {
    await page.goto(rota);
    expect(await page.locator("script:not([src])").count(), rota).toBe(0);
    expect(await page.locator("[style]").count(), rota).toBe(0);
  }
});
