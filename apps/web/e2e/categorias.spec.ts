import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const barra = (page: Page) => page.getByRole("navigation", { name: "Categorias" });
const item = (page: Page, nome: string) => barra(page).getByRole("link", { name: new RegExp(`^${nome}`) });
const teto = (page: Page) => item(page, "Casa").locator(".teto");
const transform = (page: Page, seletor: string) => page.locator(seletor).first().evaluate((el) => getComputedStyle(el).transform);

test.describe("barra lateral a 1280px", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("fica à esquerda dos cards, coluna colada (sticky) e com o item gamer primeiro", async ({ page }) => {
    await page.goto("/");
    const caixaBarra = await barra(page).boundingBox();
    const primeiroCard = await page.locator("[data-lista] > li").first().boundingBox();
    expect(caixaBarra).not.toBeNull();
    expect(primeiroCard).not.toBeNull();
    expect(caixaBarra!.x + caixaBarra!.width).toBeLessThanOrEqual(primeiroCard!.x);
    expect(caixaBarra!.width).toBeGreaterThan(220);
    expect(caixaBarra!.width).toBeLessThan(290);
    // A coluna toda (categorias + filtros) é que fica presa: o aside, não só a lista de categorias.
    await expect(page.locator("aside.com-barra-lado")).toHaveCSS("position", "sticky");

    const primeiro = barra(page).getByRole("link").first();
    await expect(primeiro).toContainText("Achados gamer");
    await expect(primeiro).toHaveAttribute("href", "/categoria/games");
    await expect(primeiro).toHaveCSS("background-color", "rgb(26, 27, 30)");
  });

  test("todos os itens têm alvo de toque de 44px", async ({ page }) => {
    await page.goto("/");
    const todos = await barra(page).getByRole("link").all();
    expect(todos.length).toBeGreaterThan(4);
    for (const link of todos) {
      const caixa = await link.boundingBox();
      expect(caixa!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("na página de categoria a barra marca a categoria atual", async ({ page }) => {
    await page.goto("/categoria/casa");
    await expect(barra(page).locator("[aria-current='page']")).toHaveCount(1);
    await expect(item(page, "Casa")).toHaveAttribute("aria-current", "page");
    expect((await barra(page).boundingBox())!.x).toBeLessThan((await page.locator("[data-lista] > li").first().boundingBox())!.x);
  });

  test("com o mouse em cima, o telhado da casa entra (transform computado muda)", async ({ page }) => {
    await page.goto("/");
    await expect(teto(page)).toHaveCSS("opacity", "0");
    const antes = await transform(page, ".teto");
    expect(antes).not.toBe("none");
    await item(page, "Casa").hover();
    await expect.poll(() => transform(page, ".teto")).toBe("none");
    await expect(teto(page)).toHaveCSS("opacity", "1");
    expect(antes).not.toBe(await transform(page, ".teto"));
    // Ao sair, volta ao normal.
    await page.mouse.move(700, 400);
    await expect.poll(() => transform(page, ".teto")).toBe(antes);
    await expect(teto(page)).toHaveCSS("opacity", "0");
  });

  test("com o foco do teclado, a animação roda igual", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab"); // inicia a navegação por teclado
    await item(page, "Casa").focus();
    await expect(item(page, "Casa")).toBeFocused();
    await expect.poll(() => transform(page, ".teto")).toBe("none");
    await expect(teto(page)).toHaveCSS("opacity", "1");
  });

  test("em repouso nenhum filho dos ícones está animando", async ({ page }) => {
    await page.goto("/");
    await page.mouse.move(700, 400);
    const animando = await barra(page).evaluate((nav) =>
      [...nav.querySelectorAll("svg *")].filter((el) => getComputedStyle(el).animationName !== "none").map((el) => el.getAttribute("class")),
    );
    expect(animando).toEqual([]);
  });

  test("o cursor e a animação contínua só existem durante a interação", async ({ page }) => {
    await page.goto("/");
    const fone = item(page, "Celular").locator(".fone");
    await expect(fone).toHaveCSS("animation-name", "none");
    await item(page, "Celular").hover();
    await expect(fone).toHaveCSS("animation-name", "cat-vib");
  });
});

test.describe("faixa horizontal a 375px", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("rola para o lado e o item gamer é o primeiro", async ({ page }) => {
    await page.goto("/");
    const lista = barra(page).locator("ul");
    await expect(lista).toHaveCSS("overflow-x", "auto");
    const { rolavel, larg } = await lista.evaluate((el) => ({ rolavel: el.scrollWidth > el.clientWidth, larg: el.clientWidth }));
    expect(rolavel).toBe(true);
    expect(larg).toBeLessThanOrEqual(375);
    await expect(barra(page).getByRole("link").first()).toContainText("Achados gamer");
    await expect(barra(page)).not.toHaveCSS("position", "sticky");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  test("os itens da faixa também têm 44px de altura", async ({ page }) => {
    await page.goto("/");
    const todos = await barra(page).getByRole("link").all();
    expect(todos.length).toBeGreaterThan(4);
    for (const link of todos) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

test("axe da barra a 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await expect(barra(page)).toBeVisible();
  const r = await new AxeBuilder({ page }).include(".cat-barra").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations).toEqual([]);
});

test.describe("movimento reduzido", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

  test("nada se mexe: o ícone já mostra a pose final, sem transição", async ({ page }) => {
    await page.goto("/");
    // Pose final já no repouso: telhado visível, laptop aberto, telas acesas.
    await expect(teto(page)).toHaveCSS("opacity", "1");
    expect(await transform(page, ".teto")).toBe("none");
    await expect(item(page, "Informática").locator(".tampa")).toHaveCSS("transform", "none");
    await expect(item(page, "Casa").locator(".luz").first()).toHaveCSS("fill", "rgb(255, 212, 0)");
    await expect(item(page, "Celular").locator(".tela")).toHaveCSS("fill", "rgb(77, 163, 255)");

    const repouso = await item(page, "Casa").evaluate((el) => getComputedStyle(el).transform);
    await item(page, "Casa").hover();
    await item(page, "Celular").hover();
    expect(await item(page, "Casa").evaluate((el) => getComputedStyle(el).transform)).toBe(repouso);
    expect(await transform(page, ".teto")).toBe("none");
    // Nenhuma animação nem transição em nenhum filho do ícone.
    const mexendo = await barra(page).evaluate((nav) =>
      [...nav.querySelectorAll("svg, svg *")].filter((el) => {
        const e = getComputedStyle(el);
        return e.animationName !== "none" || parseFloat(e.transitionDuration) > 0;
      }).length,
    );
    expect(mexendo).toBe(0);
  });
});

for (const esquema of ["light", "dark"] as const) {
  test.describe(`axe da barra no modo ${esquema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: esquema });
    for (const rota of ["/", "/categoria/casa", "/categoria/games"]) {
      test(rota, async ({ page }) => {
        await page.goto(rota);
        await expect(barra(page)).toBeVisible();
        const r = await new AxeBuilder({ page }).include(".cat-barra").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(r.violations, JSON.stringify(r.violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.target) })), null, 1)).toEqual([]);
      });
    }
  });
}
