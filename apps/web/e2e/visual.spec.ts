import { expect, test } from "@playwright/test";

test("cabeçalho em uma linha a 960px", async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 800 });
  await page.goto("/");
  const busca = page.locator("[data-busca]");
  await expect(busca).toBeVisible();
  const marca = await page.locator(".marca").boundingBox();
  const caixaBusca = await busca.boundingBox();
  const barra = await page.locator(".barra").boundingBox();
  expect(Math.abs((marca?.y ?? 0) - (caixaBusca?.y ?? 999))).toBeLessThan(12);
  expect(barra?.height ?? 999).toBeLessThan(80);
});

for (const largura of [641, 390]) {
  test(`cabeçalho a ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto("/");
    const busca = page.locator("[data-busca]");
    await expect(busca).toBeVisible();
    const marca = await page.locator(".marca").boundingBox();
    const caixaBusca = await busca.boundingBox();
    const dy = (caixaBusca?.y ?? 0) - (marca?.y ?? 0);
    if (largura >= 640) {
      expect(Math.abs(dy)).toBeLessThan(12);
    } else {
      expect(dy).toBeGreaterThanOrEqual(marca?.height ?? 999);
    }
  });
}

test("o logo balança de novo no hover", async ({ page }) => {
  await page.goto("/");
  const icone = page.locator(".marca-icone");
  await expect(icone).toHaveCSS("animation-name", "balanco");
  await page.locator(".marca").hover();
  await expect(icone).toHaveCSS("animation-name", "balanco-hover");
});

test("placeholder percorre os exemplos uma vez e termina em Buscar ofertas", async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto("/");
  await expect(page.locator("[data-busca]")).toBeVisible();
  const campo = page.locator("#busca-campo");
  await expect.poll(async () => campo.getAttribute("placeholder"), { timeout: 3000 }).not.toBe("Buscar ofertas");
  await expect(campo).toHaveAttribute("placeholder", "Buscar ofertas", { timeout: 30_000 });
  await page.waitForTimeout(2500);
  await expect(campo).toHaveAttribute("placeholder", "Buscar ofertas");
});

test("placeholder se escreve e para no foco", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-busca]")).toBeVisible();
  const campo = page.locator("#busca-campo");
  await page.waitForTimeout(1500);
  const texto = (await campo.getAttribute("placeholder")) ?? "";
  expect(texto.startsWith("Buscar ")).toBe(true);
  expect(texto).not.toBe("Buscar ofertas");
  await campo.focus();
  await expect(campo).toHaveAttribute("placeholder", "Buscar ofertas");
});

test.describe("movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });
  test("o placeholder continua Buscar ofertas", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-busca]")).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.locator("#busca-campo")).toHaveAttribute("placeholder", "Buscar ofertas");
  });
});
