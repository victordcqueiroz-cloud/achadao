import { expect, test } from "@playwright/test";

test.describe("toque", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 800 } });
  test("o balão continua visível depois de levantar o dedo", async ({ page }) => {
    await abrirOfertaComGrafico(page);
    const svg = page.locator("figure.grafico svg");
    await svg.scrollIntoViewIfNeeded();
    const c = (await svg.boundingBox())!;
    await page.touchscreen.tap(c.x + c.width * 0.5, c.y + c.height * 0.4);
    const balao = svg.locator("[data-balao]");
    await expect(balao).toHaveAttribute("visibility", "visible");
    await page.waitForTimeout(500);
    await expect(balao).toHaveAttribute("visibility", "visible");
  });
});

async function abrirOfertaComGrafico(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  const links = await page.locator("a[href^='/oferta/']").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
  for (const href of [...new Set(links)].slice(0, 15)) {
    await page.goto(href);
    if ((await page.locator("figure.grafico svg").count()) > 0) return;
  }
  throw new Error("nenhuma oferta com gráfico encontrada");
}

test("o gráfico da oferta tem eixo de reais, 4 datas terminando em hoje e legenda do típico", async ({ page }) => {
  await abrirOfertaComGrafico(page);
  const fig = page.locator("figure.grafico");
  await expect(fig.getByText("Preço por dia (R$) nos últimos 60 dias")).toBeVisible();
  const textos = await fig.locator("svg text.eixo").allTextContents();
  expect(textos.filter((t) => /^R\$ \d+$/.test(t))).toHaveLength(3);
  const datas = textos.filter((t) => !/^R\$/.test(t));
  expect(datas).toHaveLength(4);
  expect(datas.at(-1)).toBe("hoje");
  expect(datas[0]).toMatch(/^\d{1,2} [a-z]{3}$/);
  await expect(fig.locator(".legenda")).toContainText(/típico R\$/);
  await expect(fig.getByText("Toque ou passe o mouse no gráfico")).toBeVisible();
});

test("passar o mouse mostra o balão com data e preço", async ({ page }) => {
  await abrirOfertaComGrafico(page);
  const svg = page.locator("figure.grafico svg");
  const balao = svg.locator("[data-balao]");
  await expect(balao).toHaveAttribute("visibility", "hidden");
  await svg.scrollIntoViewIfNeeded();
  const caixa = (await svg.boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width * 0.5, caixa.y + caixa.height * 0.4);
  await expect(balao).toHaveAttribute("visibility", "visible");
  await expect(balao.locator("text")).toHaveText(/^\d{1,2} [a-z]{3} · R\$ /);
  await page.mouse.move(0, 0);
  await expect(balao).toHaveAttribute("visibility", "hidden");
});
