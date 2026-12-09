import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });

const CHAVE = "achadao:favoritos";
const aviso = (page: Page) => page.locator(".aviso-flutuante");
const primeiroCard = (page: Page) => page.locator("[data-lista] .card").first();
const slugDe = async (page: Page) => (await primeiroCard(page).locator("button[data-favorito]").getAttribute("data-favorito")) ?? "";
const salvos = (page: Page) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? "[]") as string[], CHAVE);

/** Pressiona no meio do card (o link do título cobre o card inteiro). Devolve o ponto usado. */
async function pressionar(page: Page): Promise<{ x: number; y: number }> {
  const card = primeiroCard(page);
  await card.scrollIntoViewIfNeeded();
  const c = (await card.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  const ponto = { x: c.x + c.width / 2, y: c.y + c.height * 0.45 };
  await page.mouse.move(ponto.x, ponto.y);
  await page.mouse.down();
  return ponto;
}

async function abrir(page: Page, comDica = false): Promise<void> {
  if (!comDica) await page.addInitScript(() => localStorage.setItem("achadao:dica-segurar", "1"));
  await page.goto("/");
  await expect(primeiroCard(page).locator("button[data-favorito]")).toBeVisible();
}

test("segurar um card por 1 s salva, mostra \"Salvo na sua lista\" e não abre a oferta", async ({ page }) => {
  await abrir(page);
  const url = page.url();
  const slug = await slugDe(page);
  await pressionar(page);
  await page.waitForTimeout(1000);
  await expect(primeiroCard(page).locator(".agua .ok")).toContainText("Salvo na sua lista");
  // A onda é duas vezes mais larga que a água (a animação a desliza): img/svg { max-width: 100% } não pode encolhê-la.
  const larguras = await primeiroCard(page).locator(".agua .onda").first().evaluate((el) => ({ onda: el.getBoundingClientRect().width, pai: (el.parentElement as HTMLElement).getBoundingClientRect().width }));
  expect(larguras.onda).toBeGreaterThan(larguras.pai * 1.9);
  expect(larguras.onda).toBeLessThan(larguras.pai * 2.1);
  await page.mouse.up();
  await expect(aviso(page)).toContainText("Salvo em Salvos");
  expect(await salvos(page)).toContain(slug);
  await page.waitForTimeout(400);
  expect(page.url()).toBe(url);
});

test("soltar antes de 140 ms abre a oferta normalmente (clique)", async ({ page }) => {
  await abrir(page);
  const ponto = await pressionar(page);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/oferta\//);
  expect(ponto.x).toBeGreaterThan(0);
  await expect(page.locator(".agua")).toHaveCount(0);
});

test("soltar no meio não salva e a água some", async ({ page }) => {
  await abrir(page);
  // Sem navegar ao soltar: assim o teste prova que a água sai do DOM, e não que a página trocou.
  await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault(), true));
  await pressionar(page);
  await page.waitForTimeout(140 + 300);
  await expect(page.locator(".agua")).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator(".agua")).toHaveCount(0, { timeout: 600 });
  expect(await salvos(page)).toEqual([]);
});

test("mover 20px durante o segurar cancela", async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault(), true));
  const { x, y } = await pressionar(page);
  await page.waitForTimeout(140 + 250);
  await expect(page.locator(".agua")).toHaveCount(1);
  await page.mouse.move(x + 20, y);
  await expect(page.locator(".agua")).toHaveCount(0, { timeout: 600 });
  await page.waitForTimeout(900);
  await page.mouse.up();
  expect(await salvos(page)).toEqual([]);
});

test("segurar uma oferta já salva mostra \"Já está nos Salvos\" e continua salva", async ({ page }) => {
  await abrir(page);
  const slug = await slugDe(page);
  await page.evaluate(([c, s]) => localStorage.setItem(c as string, JSON.stringify([s])), [CHAVE, slug]);
  await page.reload();
  await expect(primeiroCard(page).locator("button[data-favorito]")).toHaveAttribute("aria-pressed", "true");
  await pressionar(page);
  await page.waitForTimeout(1000);
  await expect(primeiroCard(page).locator(".agua .ok")).toContainText("Já está nos Salvos");
  await page.mouse.up();
  expect(await salvos(page)).toEqual([slug]);
  await expect(primeiroCard(page).locator("button[data-favorito]")).toHaveAttribute("aria-pressed", "true");
});

test("\"Desfazer\" no aviso tira dos Salvos", async ({ page }) => {
  await abrir(page);
  const slug = await slugDe(page);
  await pressionar(page);
  await page.waitForTimeout(1000);
  await page.mouse.up();
  await expect(aviso(page)).toContainText("Salvo em Salvos");
  expect(await salvos(page)).toContain(slug);
  await aviso(page).getByRole("button", { name: "Desfazer" }).click();
  expect(await salvos(page)).not.toContain(slug);
  await expect(primeiroCard(page).locator("button[data-favorito]")).toHaveAttribute("aria-pressed", "false");
  await expect(aviso(page).getByRole("button", { name: "Desfazer" })).toBeHidden();
});

test("o coração também mostra o aviso com Desfazer", async ({ page }) => {
  await abrir(page);
  await primeiroCard(page).locator("button[data-favorito]").click();
  await expect(aviso(page)).toContainText("Salvo em Salvos");
  await primeiroCard(page).locator("button[data-favorito]").click();
  await expect(aviso(page)).toContainText("Removido dos Salvos");
});

test("o aviso some sozinho em cerca de 3,2 s", async ({ page }) => {
  await abrir(page);
  await primeiroCard(page).locator("button[data-favorito]").click();
  await expect(aviso(page)).toContainText("Salvo em Salvos");
  await expect(aviso(page).getByRole("button", { name: "Desfazer" })).toBeHidden({ timeout: 4500 });
});

test("a dica aparece uma vez só", async ({ page }) => {
  await page.goto("/");
  await expect(aviso(page)).toContainText("Dica: segure um card para salvar na sua lista", { timeout: 4000 });
  expect(await page.evaluate(() => localStorage.getItem("achadao:dica-segurar"))).toBe("1");
  await page.reload();
  await page.waitForTimeout(2600);
  await expect(aviso(page)).not.toContainText("Dica:");
});

test("com localStorage bloqueado (setItem lança) segurar ainda mostra a água e não quebra", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("bloqueado", "QuotaExceededError");
    };
  });
  await page.goto("/");
  await expect(primeiroCard(page).locator("button[data-favorito]")).toBeVisible();
  await pressionar(page);
  await page.waitForTimeout(500);
  await expect(page.locator(".agua")).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expect(aviso(page)).toContainText("Salvo em Salvos");
  expect(erros).toEqual([]);
});

test("depois de um segurar o menu de toque longo é cancelado só dentro do card e um toque novo abre a oferta", async ({ page }) => {
  await abrir(page);
  await pressionar(page);
  await page.waitForTimeout(1000);
  await page.mouse.up();
  const cancelado = await page.evaluate(() => {
    const dentro = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.querySelector(".card")?.dispatchEvent(dentro);
    const fora = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(fora);
    return [dentro.defaultPrevented, fora.defaultPrevented];
  });
  expect(cancelado).toEqual([true, false]);
  // Novo toque normal depois do segurar abre a oferta (o clique engolido vale uma vez só).
  const caixa = (await primeiroCard(page).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  await page.waitForTimeout(1000);
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height * 0.45);
  await expect(page).toHaveURL(/\/oferta\//);
});

test("Ctrl-clique logo depois de um segurar não é engolido (abre a oferta em outra aba)", async ({ page, context }) => {
  await abrir(page);
  const url = page.url();
  const caixa0 = await (async () => {
    await primeiroCard(page).scrollIntoViewIfNeeded();
    return (await primeiroCard(page).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  })();
  await pressionar(page);
  await page.waitForTimeout(1000);
  await page.mouse.up();
  const nova = context.waitForEvent("page", { timeout: 3000 });
  await page.keyboard.down("Control");
  await page.mouse.click(caixa0.x + caixa0.width / 2, caixa0.y + caixa0.height * 0.45);
  await page.keyboard.up("Control");
  const aba = await nova;
  expect(aba.url()).toMatch(/\/oferta\//);
  expect(page.url()).toBe(url);
});

test("segurar o coração ou o centro de Ver oferta não começa a água", async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault(), true));
  const card = primeiroCard(page);
  await card.scrollIntoViewIfNeeded();
  for (const alvo of [card.locator("button[data-favorito]"), card.locator(".ver")]) {
    const c = (await alvo.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await expect(page.locator(".agua")).toHaveCount(0);
    await page.mouse.up();
  }
});

test("a dica não troca um aviso aberto", async ({ page }) => {
  await page.goto("/");
  await primeiroCard(page).locator("button[data-favorito]").click();
  await expect(aviso(page)).toContainText("Salvo em Salvos");
  await page.waitForTimeout(2200);
  await expect(aviso(page)).not.toContainText("Dica:");
});
