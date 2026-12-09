import { expect, test } from "@playwright/test";

const visiveis = (page: import("@playwright/test").Page) => page.locator("[data-lista] > li:not([hidden])");

test.describe("celular (390px)", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('a lista começa com a barra: botão Filtros, ordem e "N ofertas"; o formulário não ocupa a tela', async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const barra = page.locator("[data-barra]");
    await expect(barra).toBeVisible();
    await expect(page.getByRole("button", { name: "Filtros", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ordenar por/ })).toBeVisible();
    await expect(barra.locator("[data-contagem]")).toHaveText(/^\d+ ofertas?$/);
    expect((await barra.boundingBox())?.height ?? 999).toBeLessThanOrEqual(60);
    // Nenhum grupo de filtro visível antes do primeiro card (o formulário mora na gaveta fechada).
    await expect(page.locator("fieldset:visible")).toHaveCount(0);
    await expect(page.locator("dialog[data-gaveta-filtros]")).not.toBeVisible();
  });

  test('Filtros abre a gaveta; marcar Frete grátis já muda a lista e o botão mostra "Ver N ofertas" com o N certo', async ({ page }) => {
    await page.goto("/");
    const antes = await visiveis(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    await expect(gaveta).toBeVisible();
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    const n = await visiveis(page).count();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(antes);
    await expect(gaveta.getByRole("button", { name: `Ver ${n} ${n === 1 ? "oferta" : "ofertas"}` })).toBeVisible();
    await gaveta.getByRole("checkbox", { name: "Frete grátis" }).check();
    const m = await visiveis(page).count();
    await expect(gaveta.getByRole("button", { name: `Ver ${m} ${m === 1 ? "oferta" : "ofertas"}` })).toBeVisible();
    for (const li of await visiveis(page).all()) await expect(li).toHaveAttribute("data-frete", "0");
  });

  test('fechar pelo × desfaz o que mudou; "Ver N ofertas" mantém', async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    const total = await visiveis(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    expect(await visiveis(page).count()).toBeLessThan(total);
    await gaveta.getByRole("button", { name: "Fechar filtros" }).click();
    await expect(gaveta).not.toBeVisible();
    await expect(visiveis(page)).toHaveCount(total);
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await expect(gaveta.getByRole("checkbox", { name: "Menor em 60 dias" })).not.toBeChecked();

    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    const n = await visiveis(page).count();
    await gaveta.getByRole("button", { name: /^Ver \d+ ofertas?$/ }).click();
    await expect(gaveta).not.toBeVisible();
    await expect(visiveis(page)).toHaveCount(n);
    await expect(page.locator("[data-aplicados] .aplic")).toHaveCount(1);
  });

  test("clicar no fundo e Esc também desfazem", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    const total = await visiveis(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    await page.mouse.click(195, 40); // acima da gaveta = no fundo
    await expect(gaveta).not.toBeVisible();
    await expect(visiveis(page)).toHaveCount(total);
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    await page.keyboard.press("Escape");
    await expect(gaveta).not.toBeVisible();
    await expect(visiveis(page)).toHaveCount(total);
  });

  test("arrastar a alça 200px para baixo fecha e desfaz", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    const total = await visiveis(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    expect(await visiveis(page).count()).toBeLessThan(total);
    await page.waitForTimeout(600); // a subida (--dur-media) terminou
    const alca = await gaveta.locator("[data-alca]").boundingBox();
    if (!alca) throw new Error("sem alça");
    const x = alca.x + alca.width / 2;
    const y = alca.y + alca.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 100, { steps: 5 });
    await page.mouse.move(x, y + 200, { steps: 5 });
    await page.mouse.up();
    await expect(gaveta).not.toBeVisible();
    await expect(visiveis(page)).toHaveCount(total);
  });

  test("arrastar pouco (40px, devagar) não fecha", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await page.waitForTimeout(600); // a subida (--dur-media) terminou
    const alca = await gaveta.locator("[data-alca]").boundingBox();
    if (!alca) throw new Error("sem alça");
    const x = alca.x + alca.width / 2;
    const y = alca.y + alca.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 40, { steps: 4 });
    await page.waitForTimeout(500);
    await page.mouse.up();
    await page.waitForTimeout(500);
    await expect(gaveta).toBeVisible();
  });

  test("cada filtro ativo vira pílula com × que remove", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const total = await visiveis(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    await gaveta.getByRole("checkbox", { name: "Frete grátis" }).check();
    await gaveta.getByRole("button", { name: /^Ver \d+ ofertas?$/ }).click();
    const pilulas = page.locator("[data-aplicados] .aplic");
    await expect(pilulas).toHaveCount(2);
    await expect(page.locator("[data-n-filtros-valor]")).toHaveText("2");
    await page.getByRole("button", { name: "Remover filtro Menor em 60 dias" }).click();
    await expect(pilulas).toHaveCount(1);
    await page.getByRole("button", { name: "Remover filtro Frete grátis" }).click();
    await expect(pilulas).toHaveCount(0);
    await expect(visiveis(page)).toHaveCount(total);
    await expect(page.locator("[data-n-filtros]")).toBeHidden();
  });

  test("o botão de ordem troca para a próxima ordem e a lista reordena", async ({ page }) => {
    await page.goto("/");
    const botao = page.getByRole("button", { name: /Ordenar por/ });
    await expect(botao).toContainText("Desconto real");
    await botao.click();
    await expect(botao).toContainText("Menor preço");
    const precos = await visiveis(page).evaluateAll((els) =>
      els.filter((e) => (e as HTMLElement).dataset["disponivel"] === "true").map((e) => Number((e as HTMLElement).dataset["preco"]) + Number((e as HTMLElement).dataset["frete"] ?? 0)),
    );
    expect(precos).toEqual([...precos].sort((a, b) => a - b));
    await botao.click();
    await expect(botao).toContainText("Conferidas agora");
    await botao.click();
    await expect(botao).toContainText("Desconto real");
  });

  test("a barra fica fixa ao rolar a lista, logo abaixo do cabeçalho", async ({ page }) => {
    await page.goto("/");
    const barra = page.locator("[data-barra]");
    await barra.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 1500));
    await page.waitForTimeout(400);
    const caixa = await barra.boundingBox();
    const topo = await page.locator("header.topo").boundingBox();
    expect(caixa).not.toBeNull();
    expect(caixa!.y).toBeGreaterThanOrEqual(0);
    expect(caixa!.y).toBeLessThan(80);
    // Não fica escondida atrás do cabeçalho preso.
    expect(caixa!.y).toBeGreaterThanOrEqual((topo?.y ?? 0) + (topo?.height ?? 0) - 2);
    await expect(barra).toBeInViewport();
  });

  test("abrir e fechar a gaveta pelo teclado devolve o foco ao botão Filtros", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const botao = page.getByRole("button", { name: "Filtros", exact: true });
    await botao.focus();
    await page.keyboard.press("Enter");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    await expect(gaveta).toBeVisible();
    await expect(page.locator("body")).toHaveClass(/gaveta-aberta/);
    await page.keyboard.press("Escape");
    await expect(gaveta).not.toBeVisible();
    await expect(botao).toBeFocused();
    await expect(page.locator("body")).not.toHaveClass(/gaveta-aberta/);
  });

  test("reabrir logo depois de fechar não derruba a gaveta nem solta a trava; dispensar devolve o foco", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    const botao = page.getByRole("button", { name: "Filtros", exact: true });
    await botao.click();
    await page.waitForTimeout(500);
    await gaveta.getByRole("button", { name: "Ver 5 ofertas" }).click(); // começa a animação de saída
    await botao.dispatchEvent("click"); // reabre na hora (a gaveta de saída ainda está aberta, em fechando)
    await page.waitForTimeout(700);
    await expect(gaveta).toBeVisible();
    await expect(page.locator("body")).toHaveClass(/gaveta-aberta/);
    await page.keyboard.press("Escape");
    await expect(gaveta).not.toBeVisible();
    await expect(botao).toBeFocused();
    await expect(page.locator("body")).not.toHaveClass(/gaveta-aberta/);
  });

  test("o rodapé da gaveta respeita a área segura e cabe na tela", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    const ver = page.locator("dialog[data-gaveta-filtros] [data-ver]");
    await expect(ver).toBeInViewport();
    await page.waitForTimeout(600);
    const b = await ver.boundingBox();
    expect((b?.y ?? 0) + (b?.height ?? 0)).toBeLessThanOrEqual(800);
  });

  test("com a gaveta aberta a 390px, mudar para 1280px fecha a gaveta, o form vai para a lateral e o filtro marcado continua", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const gaveta = page.locator("dialog[data-gaveta-filtros]");
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await gaveta.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    const n = await visiveis(page).count();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(gaveta).not.toBeVisible();
    const lateral = page.locator("[data-lateral]");
    await expect(lateral.locator("form[data-filtros]")).toBeVisible();
    await expect(lateral.getByRole("checkbox", { name: "Menor em 60 dias" })).toBeChecked();
    await expect(visiveis(page)).toHaveCount(n);
    await expect(page.locator("body")).not.toHaveClass(/gaveta-aberta/);
    // E de volta ao celular o formulário retorna para a gaveta.
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(gaveta.locator("form[data-filtros]")).toHaveCount(1);
  });

  test("ao cruzar para o PC com a gaveta aberta, o foco vai para o mesmo controle na lateral", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await page.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    await page.getByRole("checkbox", { name: "Menor em 60 dias" }).focus();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator("[data-lateral]").getByRole("checkbox", { name: "Menor em 60 dias" })).toBeFocused();
  });
});

test.describe("PC (1280px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("os filtros aparecem na lateral abaixo das categorias e valem na hora", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const lado = page.locator("aside");
    const categorias = await lado.locator("nav.cat-barra").boundingBox();
    const form = lado.locator("form[data-filtros]");
    await expect(form).toBeVisible();
    const f = await form.boundingBox();
    expect(f!.y).toBeGreaterThan(categorias!.y + categorias!.height - 2);
    const total = await visiveis(page).count();
    await form.getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    expect(await visiveis(page).count()).toBeLessThan(total);
    await expect(page.locator("[data-aplicados] .aplic")).toHaveCount(1);
    await form.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(visiveis(page)).toHaveCount(total);
  });

  test('com um filtro ativo, "Limpar" aparece na barra e desmarca tudo, menos a ordem', async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    const limpar = page.locator("[data-barra]").getByRole("button", { name: "Limpar", exact: true });
    await expect(limpar).toBeHidden();
    const total = await visiveis(page).count();
    await page.locator("[data-lateral]").getByRole("radio", { name: "Menor preço final" }).check();
    await page.locator("[data-lateral]").getByRole("checkbox", { name: "Menor em 60 dias" }).check();
    await expect(limpar).toBeVisible();
    await limpar.click();
    await expect(visiveis(page)).toHaveCount(total);
    await expect(limpar).toBeHidden();
    await expect(page.locator("[data-lateral]").getByRole("radio", { name: "Menor preço final" })).toBeChecked();
  });

  test("o botão Filtros não aparece", async ({ page }) => {
    await page.goto("/categoria/eletronicos");
    await expect(page.locator("[data-barra]")).toBeVisible();
    await expect(page.getByRole("button", { name: "Filtros", exact: true })).toBeHidden();
  });

  test("na home, mudar um filtro com a lista fora da vista rola até ela", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.locator("[data-lateral]").getByRole("checkbox", { name: "Frete grátis" }).check();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    await expect(page.locator("[data-lista] > li:not([hidden])").first()).toBeInViewport();
  });
});
