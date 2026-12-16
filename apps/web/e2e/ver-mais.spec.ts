import { expect, test, type Page } from "@playwright/test";

// O snapshot de exemplo tem menos ofertas que uma página, então a lista vem inteira e sem botão.
test("com poucas ofertas a página inicial mostra todas e não tem \"Ver mais\"", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("form[data-filtros]")).toBeAttached();
  await expect(page.locator("[data-ver-mais]")).toHaveCount(0);
  await expect(page.locator("[data-ver-mais-sem-js]")).toHaveCount(0);
});

/**
 * Para testar a lista dividida sem um snapshot enorme, a resposta de "/" é trocada no caminho: a mesma página,
 * dividida em 10 por vez, com o botão que o servidor põe quando a lista passa de uma página.
 */
async function abrirDividida(page: Page, porPagina = 10): Promise<number> {
  let total = 0;
  await page.route("/", async (route) => {
    const resposta = await route.fetch();
    let html = await resposta.text();
    total = Number(/data-lista data-total="(\d+)"/.exec(html)?.[1] ?? 0);
    html = html
      .replace(/(<ul class="grade" data-lista data-total="\d+")/, `$1 data-por-pagina="${porPagina}" data-resto="/lista-inicio.json"`)
      .replace(/(<p class="vazio" data-sem-resultado)/, '<div class="mais"><button type="button" class="ver-mais" data-ver-mais hidden>Ver mais ofertas</button><a class="ver-mais" href="/categorias" data-ver-mais-sem-js>Ver mais ofertas por categoria</a><p class="erro-mais" data-erro-mais role="status"></p></div>$1');
    await route.fulfill({ response: resposta, body: html });
  });
  await page.goto("/");
  await expect(page.locator("form[data-filtros]")).toBeAttached();
  return total;
}

const visiveis = (page: Page) => page.locator("[data-lista] > li:not([hidden])");

test("lista dividida: mostra uma página, \"Ver mais\" traz a próxima e leva o foco ao primeiro card novo", async ({ page }) => {
  const total = await abrirDividida(page);
  expect(total).toBeGreaterThan(20);
  await expect(visiveis(page)).toHaveCount(10);
  await expect(page.locator("form[data-filtros] [data-status]")).toHaveText(`${total} ofertas`);
  const botao = page.getByRole("button", { name: "Ver mais ofertas" });
  await expect(botao).toBeVisible();
  await expect(page.locator("[data-ver-mais-sem-js]")).toBeHidden();
  await botao.click();
  await expect(visiveis(page)).toHaveCount(20);
  await expect(visiveis(page).nth(10).locator(".titulo a")).toBeFocused();
});

test("lista dividida: o botão some quando tudo já aparece", async ({ page }) => {
  const total = await abrirDividida(page, 15);
  const botao = page.getByRole("button", { name: "Ver mais ofertas" });
  for (let mostradas = 15; mostradas < total; mostradas += 15) await botao.click();
  await expect(visiveis(page)).toHaveCount(total);
  await expect(botao).toBeHidden();
});

test("lista dividida: mexer num filtro volta para a primeira página e conta as filtradas", async ({ page }) => {
  await abrirDividida(page);
  await page.getByRole("button", { name: "Ver mais ofertas" }).click();
  await expect(visiveis(page)).toHaveCount(20);
  await page.getByRole("radio", { name: "Menor preço final" }).check();
  await expect(visiveis(page)).toHaveCount(10);
});
