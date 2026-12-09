import { expect, test, type Page } from "@playwright/test";
import snapshot from "../src/dados/snapshot.json" with { type: "json" };

const FAVORITOS = "achadao:favoritos";
const slugs = snapshot.ofertas.map((o) => o.slug);

const lerJson = (page: Page, chave: string) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? "null") as unknown, chave);

test("/categorias lista todas as categorias do snapshot com contagem e \"Achados gamer\" primeiro; cada cartão linka /categoria/slug", async ({ page }) => {
  await page.goto("/categorias");
  const cartoes = page.locator("[data-categorias] a");
  await expect(cartoes).toHaveCount(snapshot.categorias.length);
  await expect(cartoes.first()).toContainText("Achados gamer");
  await expect(cartoes.first()).toHaveAttribute("href", "/categoria/games");
  for (const c of snapshot.categorias) {
    const link = page.locator(`[data-categorias] a[href="/categoria/${c.slug}"]`);
    await expect(link).toHaveCount(1);
    await expect(link).toContainText(String(c.total));
  }
});

test("/salvos vazio mostra \"Nada salvo ainda\" e o botão Ver ofertas", async ({ page }) => {
  await page.goto("/salvos");
  await expect(page.getByText("Nada salvo ainda")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver ofertas" })).toHaveAttribute("href", "/");
});

test("/salvos com 2 favoritos mostra 2 cards e remover tira da lista", async ({ page }) => {
  await page.addInitScript(([chave, a, b]) => localStorage.setItem(chave as string, JSON.stringify([a, b])), [FAVORITOS, slugs[0], slugs[1]]);
  await page.goto("/salvos");
  const cards = page.locator("[data-salvos-lista] .card");
  await expect(cards).toHaveCount(2);
  await cards.first().locator("button[data-favorito]").click();
  await expect(cards).toHaveCount(1);
  expect(((await lerJson(page, FAVORITOS)) as string[]).length).toBe(1);
});

test("abrir /oferta/x registra em Vistos e /mais mostra o item; Limpar esvazia", async ({ page }) => {
  await page.goto(`/oferta/${slugs[0]}`);
  await expect.poll(() => lerJson(page, "achadao:vistos")).toEqual([slugs[0]]);
  await page.goto(`/oferta/${slugs[1]}`);
  await expect.poll(() => lerJson(page, "achadao:vistos")).toEqual([slugs[1], slugs[0]]);
  await page.goto("/mais");
  const itens = page.locator("[data-vistos-lista] a");
  await expect(itens).toHaveCount(2);
  await expect(itens.first()).toHaveAttribute("href", `/oferta/${slugs[1]}`);
  await page.getByRole("button", { name: "Limpar vistos" }).click();
  await expect(itens).toHaveCount(0);
  await expect(page.getByText("Nada visto ainda")).toBeVisible();
  expect(await lerJson(page, "achadao:vistos")).toEqual([]);
});

test("/mais: a sanfona \"Como funcionam os selos\" abre e mostra exemplos de selo", async ({ page }) => {
  await page.goto("/mais");
  const sanfona = page.locator("details.acc");
  await expect(sanfona.locator(".selo")).toHaveCount(6);
  await expect(sanfona.locator(".selo").first()).toBeHidden();
  await sanfona.getByText("Como funcionam os selos").click();
  await expect(sanfona).toHaveAttribute("open", "");
  await expect(sanfona.locator(".selo").first()).toBeVisible();
  await expect(sanfona.getByText("Exemplo").first()).toBeVisible();
  for (const v of ["bom", "neutro", "maquiado", "formacao"]) await expect(sanfona.locator(`.selo-${v}`).first()).toHaveCount(1);
});

test("/mais: escolher Escuro põe data-tema=escuro e sobrevive ao recarregar; Automático tira", async ({ page }) => {
  await page.goto("/mais");
  const html = page.locator("html");
  const grupo = page.getByRole("group", { name: "Tema" });
  await expect(grupo.getByRole("button", { name: "Automático" })).toHaveAttribute("aria-pressed", "true");
  await grupo.getByRole("button", { name: "Escuro" }).click();
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await expect(grupo.getByRole("button", { name: "Escuro" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await expect(grupo.getByRole("button", { name: "Escuro" })).toHaveAttribute("aria-pressed", "true");
  await grupo.getByRole("button", { name: "Claro" }).click();
  await expect(html).toHaveAttribute("data-tema", "claro");
  await grupo.getByRole("button", { name: "Automático" }).click();
  await expect(html).not.toHaveAttribute("data-tema", /.*/);
  expect(await page.evaluate(() => localStorage.getItem("achadao:tema"))).toBe("auto");
});

test("/mais: armazenamento bloqueado não quebra o tema nem os vistos", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("bloqueado");
    };
  });
  await page.goto("/mais");
  await page.getByRole("group", { name: "Tema" }).getByRole("button", { name: "Escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  await expect(page.getByText("Nada visto ainda")).toBeVisible();
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const rota of ["/salvos", "/mais"]) {
    test(`${rota} mostra o aviso do noscript`, async ({ page }) => {
      await page.goto(rota);
      const aviso = await page.locator("main noscript").evaluate((n) => n.textContent ?? "");
      expect(aviso).toContain("precisam de JavaScript");
    });
  }
});

test("/salvos: falha ao carregar as ofertas mostra mensagem honesta com link para tentar de novo", async ({ page }) => {
  await page.addInitScript(([chave, a]) => localStorage.setItem(chave as string, JSON.stringify([a])), [FAVORITOS, slugs[0]]);
  await page.route("**/busca.json", (r) => r.abort());
  await page.goto("/salvos");
  await expect(page.getByText("Não foi possível carregar as ofertas agora.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Tentar de novo" })).toBeVisible();
});
