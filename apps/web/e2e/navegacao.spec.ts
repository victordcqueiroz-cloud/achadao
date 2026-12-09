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

    const botao = page.getByRole("button", { name: "Pausar faixa" });
    await botao.click();
    await page.mouse.move(0, 400);
    await expect(page.getByRole("button", { name: "Pausar faixa" })).toHaveAttribute("aria-pressed", "true");
    await expect(trilho).toHaveCSS("animation-play-state", "paused");

    await page.getByRole("button", { name: "Pausar faixa" }).click();
    await page.mouse.move(0, 400);
    await expect(page.getByRole("button", { name: "Pausar faixa" })).toHaveAttribute("aria-pressed", "false");
    await page.locator("main").click({ position: { x: 5, y: 5 } });
    await expect(trilho).toHaveCSS("animation-play-state", "running");
  });

  test("item da faixa focado pelo teclado fica visível, em qualquer ponto da animação", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(1500); // deixa a faixa andar um pouco
    const links = page.locator("[data-faixa] .lista:not(.copia) a");
    const n = await links.count();
    for (const i of [0, n - 1]) {
      await links.nth(i).focus();
      const dentro = await links.nth(i).evaluate((el) => {
        const r = el.getBoundingClientRect();
        const j = el.closest(".janela")!.getBoundingClientRect();
        return r.left >= j.left - 1 && r.right <= j.right + 1 && r.right > 0 && r.left < window.innerWidth;
      });
      expect(dentro, `item ${i}`).toBe(true);
    }
    await expect(page.locator("[data-faixa] .trilho")).toHaveCSS("animation-play-state", "paused");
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
      await expect(page.locator("[data-faixa] [data-pausar]")).toBeHidden();
    });
  });
});

// Quais vitrines aparecem depende dos dados (uma vitrine sem ofertas nem é desenhada); o que vale sempre:
test("a página inicial: vitrines presentes têm ofertas, sem produto repetido entre elas", async ({ page }) => {
  await page.goto("/");
  const vitrines = page.locator("section[data-vitrine]");
  const total = await vitrines.count();
  const vistos = new Set<string>();
  // O destaque também conta: nenhum produto dele reaparece nas vitrines.
  const destaque = await page.locator("a.destaque-corpo").getAttribute("href");
  if (destaque) vistos.add(destaque);
  for (let i = 0; i < total; i++) {
    const links = await vitrines.nth(i).locator("li a[href^='/oferta/']").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
    expect(links.length, `vitrine ${i} sem ofertas`).toBeGreaterThan(0);
    for (const l of new Set(links)) {
      expect(vistos.has(l), `${l} em duas vitrines`).toBe(false);
      vistos.add(l);
    }
  }
  // Com quedas na faixa, algo foi promovido: o destaque ou ao menos uma vitrine (se a única queda virou o
  // destaque, as duas vitrines ficam legitimamente vazias).
  if ((await page.locator("[data-faixa] li").count()) > 0) {
    const temDestaque = await page.locator("section.destaque").count();
    expect(temDestaque + total).toBeGreaterThan(0);
  }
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
    await expect(page.locator(`[data-lista] button[data-favorito="${slug}"]`)).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("checkbox", { name: "Só favoritos" }).check();
    await expect(page.locator("[data-lista] > li:not([hidden])")).toHaveCount(1);
  });

  test("favoritar numa vitrine da home marca também a cópia na lista principal", async ({ page }) => {
    await page.goto("/");
    const naVitrine = page.locator("[data-vitrine] button[data-favorito]").first();
    const slug = await naVitrine.getAttribute("data-favorito");
    expect(slug).toBeTruthy();
    const naLista = page.locator(`[data-lista] button[data-favorito="${slug}"]`);
    await expect(naLista).toHaveCount(1);
    await expect(naLista).toHaveAttribute("aria-pressed", "false");
    await naVitrine.click();
    await expect(naVitrine).toHaveAttribute("aria-pressed", "true");
    await expect(naLista).toHaveAttribute("aria-pressed", "true");
    await naLista.click();
    await expect(naVitrine).toHaveAttribute("aria-pressed", "false");
  });

  test("filtro de frete grátis e ordenação mudam a lista", async ({ page }) => {
    await page.goto("/");
    const visiveis = page.locator("[data-lista] > li:not([hidden])");
    const antes = await visiveis.count();
    await page.getByRole("checkbox", { name: "Frete grátis" }).check();
    const depois = await visiveis.count();
    expect(depois).toBeLessThanOrEqual(antes);
    for (const li of await visiveis.all()) await expect(li).toHaveAttribute("data-frete", "0");

    await page.getByRole("radio", { name: "Menor preço final" }).check();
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
    await expect(page.locator("[data-sugestoes] a[href^='/oferta/']").first()).toBeVisible();
  });
});

test("com dados de exemplo, toda página avisa que é demonstração e fica fora dos buscadores", async ({ page }) => {
  await page.goto("/");
  const oferta = (await page.locator("[data-lista] h3 a").first().getAttribute("href")) ?? "/";
  for (const rota of ["/", "/cupons", "/como-funciona", oferta]) {
    await page.goto(rota);
    await expect(page.getByText("Site em demonstração: produtos e preços de exemplo, não são ofertas reais.")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  }
  await page.goto(oferta);
  expect(await page.locator('script[type="application/ld+json"]').count()).toBe(0);
  await expect(page.getByRole("link", { name: "Ver oferta na Loja de exemplo" })).toBeVisible();
});

test("nenhuma página de lista tem script ou estilo inline (CSP)", async ({ page }) => {
  for (const rota of ["/", "/categoria/eletronicos", "/cupons"]) {
    await page.goto(rota);
    expect(await page.locator("script:not([src])").count(), rota).toBe(0);
    expect(await page.locator("[style]").count(), rota).toBe(0);
  }
});
