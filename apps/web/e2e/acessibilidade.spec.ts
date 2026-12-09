import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const slugOferta = async (page: import("@playwright/test").Page) => {
  await page.goto("/");
  const href = await page.locator("[data-lista] h3 a").first().getAttribute("href");
  return href ?? "/";
};
const slugCategoria = async (page: import("@playwright/test").Page) => {
  await page.goto("/");
  return (await page.locator("a[href^='/categoria/']").first().getAttribute("href")) ?? "/";
};

for (const esquema of ["light", "dark"] as const) {
  test.describe(`axe no modo ${esquema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: esquema });

    const verificar = async (page: import("@playwright/test").Page, rota: string) => {
      await page.goto(rota);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
    };

    test("início", async ({ page }) => verificar(page, "/"));
    test("categoria", async ({ page }) => verificar(page, await slugCategoria(page)));
    test("oferta", async ({ page }) => verificar(page, await slugOferta(page)));
    test("cupons", async ({ page }) => verificar(page, "/cupons"));
    test("como funciona", async ({ page }) => verificar(page, "/como-funciona"));
    test("categorias", async ({ page }) => verificar(page, "/categorias"));
    test("salvos vazio", async ({ page }) => {
      await verificar(page, "/salvos");
    });
    test("salvos com ofertas", async ({ page }) => {
      await page.goto("/");
      const href = (await page.locator("[data-lista] h3 a").first().getAttribute("href")) ?? "";
      const slug = decodeURIComponent(href.split("/").pop() ?? "");
      await page.evaluate((s) => localStorage.setItem("achadao:favoritos", JSON.stringify([s])), slug);
      await page.goto("/salvos");
      await page.locator("[data-salvos-lista] .card").first().waitFor();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
    });
    test("ficha rápida aberta", async ({ page }) => {
      await page.goto("/");
      await page.locator("html[data-ficha-pronta]").waitFor({ state: "attached" });
      await page.locator("[data-lista] .card .titulo a").first().click();
      await page.locator("dialog[data-ficha-dialogo] [data-ficha]").waitFor();
      await page.waitForTimeout(450); // fim da animação de entrada (contraste medido no estado final)
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
    });
    test("mais", async ({ page }) => verificar(page, "/mais"));
    test("mais com a sanfona dos selos aberta", async ({ page }) => {
      await page.goto("/mais");
      await page.locator("details.acc summary").click();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
    });
    test("busca com resultados", async ({ page }) => {
      await page.goto("/busca?q=mouse");
      await page.locator("[data-busca-lista] .card").first().waitFor();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
    });
    test("busca com o painel de sugestões aberto", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("searchbox", { name: "Buscar ofertas" }).fill("mou");
      await page.locator("[data-sugestoes] a[href^='/oferta/']").first().waitFor();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
    });
  });
}
