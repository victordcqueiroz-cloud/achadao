import { expect, test } from "@playwright/test";

test("a 960px o cabeçalho é de celular: busca embaixo da linha do logo e barra de navegação fixa embaixo", async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 800 });
  await page.goto("/");
  const marca = await page.locator(".marca").boundingBox();
  const busca = await page.locator("form[data-busca]").boundingBox();
  expect((busca?.y ?? 0) - (marca?.y ?? 0)).toBeGreaterThanOrEqual(marca?.height ?? 999);
  await expect(page.getByRole("navigation", { name: "Principal" })).toHaveCSS("position", "fixed");
});

test("a 1024px o cabeçalho cabe numa linha só: logo, busca e links", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/");
  const marca = await page.locator(".marca").boundingBox();
  const busca = await page.locator("form[data-busca]").boundingBox();
  const barra = await page.locator(".barra").boundingBox();
  expect(Math.abs((marca?.y ?? 0) + (marca?.height ?? 0) / 2 - ((busca?.y ?? 999) + (busca?.height ?? 0) / 2))).toBeLessThan(12);
  expect(barra?.height ?? 999).toBeLessThan(80);
});

for (const largura of [641, 390]) {
  test(`cabeçalho a ${largura}px: busca na segunda linha, com botão de enviar`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto("/");
    const busca = page.locator("form[data-busca]");
    await expect(busca).toBeVisible();
    await expect(busca.getByRole("button", { name: "Buscar" })).toBeVisible();
    const marca = await page.locator(".marca").boundingBox();
    const caixaBusca = await busca.boundingBox();
    expect((caixaBusca?.y ?? 0) - (marca?.y ?? 0)).toBeGreaterThanOrEqual(marca?.height ?? 999);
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
  await page.goto("/");
  await expect(page.locator("form[data-busca]")).toHaveAttribute("data-pronta", "");
  const campo = page.locator("#q");
  await expect.poll(async () => campo.getAttribute("placeholder"), { timeout: 3000 }).not.toBe("Buscar ofertas");
  // Movimento automático: a volta inteira termina em até 5 s (restrição global).
  await expect(campo).toHaveAttribute("placeholder", "Buscar ofertas", { timeout: 5000 });
  await page.waitForTimeout(2500);
  await expect(campo).toHaveAttribute("placeholder", "Buscar ofertas");
});

test("placeholder se escreve e para no foco", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("form[data-busca]")).toHaveAttribute("data-pronta", "");
  const campo = page.locator("#q");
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
    await expect(page.locator("form[data-busca]")).toHaveAttribute("data-pronta", "");
    await page.waitForTimeout(1500);
    await expect(page.locator("#q")).toHaveAttribute("placeholder", "Buscar ofertas");
  });
});

test.describe("card de oferta", () => {
  test("hover levanta e inclina o card", async ({ page }) => {
    await page.goto("/");
    const card = page.locator(".card").first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("transform", "none", { timeout: 5000 });
    // Perto do canto superior esquerdo (não na borda: o card inclinado fugiria do ponteiro): a inclinação
    // (rotateX/rotateY) tem que aparecer na matriz 3D, não só o translate.
    const caixa = (await card.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await card.hover({ position: { x: caixa.width * 0.15, y: caixa.height * 0.15 } });
    await expect
      .poll(async () => {
        const t = await card.evaluate((el) => getComputedStyle(el).transform);
        if (!t.startsWith("matrix3d(")) return false;
        const m = t.slice(9, -1).split(",").map(Number);
        const rotY = m[2] ?? 0; // m13: nasce de rotateY
        const rotX = m[6] ?? 0; // m23: nasce de rotateX
        return Math.abs(rotY) > 0.01 && Math.abs(rotX) > 0.01;
      })
      .toBe(true);
    // Do lado oposto a inclinação inverte (o canto sob o ponteiro sobe, então os dois sinais são os contrários do top-left).
    await page.mouse.move(caixa.x + caixa.width * 0.85, caixa.y + caixa.height * 0.85 - 6);
    await expect
      .poll(async () => {
        const t = await card.evaluate((el) => getComputedStyle(el).transform);
        const m = t.startsWith("matrix3d(") ? t.slice(9, -1).split(",").map(Number) : [];
        return (m[2] ?? 0) > 0.01 && (m[6] ?? 0) > 0.01;
      })
      .toBe(true);
  });
  test("com o mouse sobre o coração o card fica reto", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    const card = page.locator("[data-lista] .card").first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("transform", "none", { timeout: 5000 });
    const caixa = (await card.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(caixa.x + caixa.width * 0.3, caixa.y + caixa.height * 0.5, { steps: 3 });
    await expect.poll(() => card.evaluate((el) => el.style.getPropertyValue("--rx"))).not.toBe("");
    const coracao = (await card.locator("button[data-favorito]").boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(coracao.x + coracao.width / 2, coracao.y + coracao.height / 2, { steps: 4 });
    await expect
      .poll(() => card.evaluate((el) => getComputedStyle(el).getPropertyValue("--rx").trim()))
      .toMatch(/^(0deg)?$/);
  });
  test("o clique em Ver oferta ainda navega", async ({ page }) => {
    await page.goto("/");
    const card = page.locator(".card").first();
    await card.scrollIntoViewIfNeeded();
    // force: o link do título cobre a pílula decorativa de propósito; o clique real cai no link.
    await card.locator(".ver").click({ force: true });
    await expect(page).toHaveURL(/\/oferta\//);
  });
});

test.describe("card com movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });
  test("hover não move o card", async ({ page }) => {
    await page.goto("/");
    const card = page.locator(".card").first();
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await page.waitForTimeout(500);
    await expect(card).toHaveCSS("transform", "none");
  });
});

async function numerosConferem(page: import("@playwright/test").Page): Promise<{ total: number; erros: string[] }> {
  return page.evaluate(() => {
    const erros: string[] = [];
    const nos = [...document.querySelectorAll<HTMLElement>("[data-contar]")].filter((n) => n.getClientRects().length > 0);
    for (const n of nos) {
      const leitor = n.parentElement?.querySelector(".so-leitor")?.textContent ?? "";
      if (n.textContent !== leitor) erros.push(`${n.textContent} != ${leitor}`);
    }
    return { total: nos.length, erros };
  });
}

test.describe("preço que conta", () => {
  test.describe("movimento reduzido", () => {
    test.use({ reducedMotion: "reduce" });
    test("o preço final aparece de imediato", async ({ page }) => {
      await page.goto("/");
      const r = await numerosConferem(page);
      expect(r.total).toBeGreaterThan(0);
      expect(r.erros).toEqual([]);
    });
  });
  test("a contagem termina no valor exato", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-contar]").first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(2000);
    const r = await numerosConferem(page);
    expect(r.total).toBeGreaterThan(0);
    expect(r.erros).toEqual([]);
  });
});

test.describe("preço que conta em conexão lenta", () => {
  // Registra todo nó [data-contar] cujo texto muda (a contagem só troca textContent).
  const registrarMudancas = `
    window.__mudou = [];
    new MutationObserver((ms) => {
      for (const m of ms) {
        // O parser do HTML só adiciona nós; trocar textContent remove o antigo (ou muda o texto).
        if (m.type === "childList" && m.removedNodes.length === 0) continue;
        const alvo = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        const no = alvo && alvo.closest ? alvo.closest("[data-contar]") : null;
        if (no) window.__mudou.push(no);
      }
    }).observe(document, { childList: true, characterData: true, subtree: true });
  `;
  test("preço já visível não volta a R$ 0,00 quando o script chega tarde", async ({ page }) => {
    await page.addInitScript(registrarMudancas);
    // Atrasa todos os scripts: a página já está pintada, com o preço final, quando o JS roda.
    await page.route("**/_astro/*.js", async (rota) => {
      await new Promise((r) => setTimeout(r, 1500));
      await rota.continue();
    });
    await page.goto("/");
    const destaque = page.locator(".destaque .numero");
    const final = (await page.locator(".destaque .preco .so-leitor").textContent()) ?? "";
    expect(final).toMatch(/^R\$\s?\d/);
    await expect(page.locator("form[data-busca]")).toHaveAttribute("data-pronta", "", { timeout: 10_000 }); // JS já rodou
    await page.waitForTimeout(1500);
    expect(await destaque.textContent()).toBe(final);
    const mudou = await destaque.evaluate((el) => (window as unknown as { __mudou: Element[] }).__mudou.includes(el));
    expect(mudou).toBe(false);
  });
  test("preço que entra em vista depois, por rolagem, ainda conta", async ({ page }) => {
    await page.addInitScript(registrarMudancas);
    await page.goto("/");
    await expect(page.locator("form[data-busca]")).toHaveAttribute("data-pronta", "");
    await page.waitForTimeout(1200);
    const ultimo = page.locator(".card .numero").last();
    await ultimo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => ultimo.evaluate((el) => (window as unknown as { __mudou: Element[] }).__mudou.includes(el)))
      .toBe(true);
  });
});

test("a largura do preço não muda enquanto ele conta (sem deslocar o layout)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("form[data-busca]")).toHaveAttribute("data-pronta", "");
  await page.waitForTimeout(1200);
  const numero = page.locator(".card .numero").last();
  // Começa a amostrar antes de rolar: um preço abaixo da dobra só conta quando entra em vista.
  await numero.evaluate((el) => {
    const w = window as unknown as { __larg: number[]; __textos: Set<string> };
    w.__larg = [];
    w.__textos = new Set();
    const amostra = () => {
      w.__larg.push(el.getBoundingClientRect().width);
      w.__textos.add(el.textContent ?? "");
      requestAnimationFrame(amostra);
    };
    amostra();
  });
  await numero.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1600);
  const r = await page.evaluate(() => {
    const w = window as unknown as { __larg: number[]; __textos: Set<string> };
    return { min: Math.min(...w.__larg), max: Math.max(...w.__larg), textos: w.__textos.size };
  });
  expect(r.textos).toBeGreaterThan(2); // contou de verdade
  expect(r.max - r.min).toBeLessThan(0.5);
  await expect(numero).toHaveCSS("font-variant-numeric", "tabular-nums");
});

test("clicar no coração solta confete que some depois", async ({ page }) => {
  await page.goto("/");
  const fav = page.locator(".card .fav").first();
  await fav.scrollIntoViewIfNeeded();
  await expect(fav).toBeVisible();
  await fav.click();
  await expect(fav).toHaveAttribute("aria-pressed", "true");
  expect(await fav.locator(".confete").count()).toBeGreaterThan(0);
  await page.waitForTimeout(800);
  expect(await page.locator(".confete").count()).toBe(0);
});

test("o indicador da ordem desliza até o rótulo marcado, também depois de redimensionar", async ({ page }) => {
  await page.goto("/");
  const indicador = page.locator(".ordem .indicador");
  const rotulo = page.locator(".ordem label", { hasText: "Menor preço final" });
  await page.getByRole("radio", { name: "Menor preço final" }).check();
  // espera --dur-media (.35s) e a mola assentar
  await page.waitForTimeout(900);
  const perto = async () => {
    const i = await indicador.boundingBox();
    const r = await rotulo.boundingBox();
    return Math.abs((i?.x ?? -999) - (r?.x ?? 999));
  };
  expect(await perto()).toBeLessThan(4);

  await page.setViewportSize({ width: 700, height: 800 });
  await page.waitForTimeout(900);
  expect(await perto()).toBeLessThan(4);
});

test("a 375px os rótulos da ordem quebram e ficam em pílulas estáticas, sem trilha única", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const opcoes = page.locator(".ordem .opcoes");
  await page.getByRole("radio", { name: "Menor preço final" }).check();
  await page.waitForTimeout(600);
  await expect(opcoes).not.toHaveClass(/com-indicador/);
  expect((await opcoes.boundingBox())?.height ?? 0).toBeGreaterThan(50); // várias linhas, cada uma sua pílula
  const rotulo = page.locator(".ordem label", { hasText: "Menor preço final" });
  const esperado = await page.evaluate(() => {
    const sonda = document.createElement("span");
    sonda.style.backgroundColor = "var(--destaque)";
    document.body.append(sonda);
    const cor = getComputedStyle(sonda).backgroundColor;
    sonda.remove();
    return cor;
  });
  await expect(rotulo).toHaveCSS("background-color", esperado);
  expect((await rotulo.boundingBox())?.height ?? 999).toBeLessThan(50);
  // Cresce a tela até caberem numa linha: o indicador volta e acompanha o marcado.
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(opcoes).toHaveClass(/com-indicador/);
  await page.waitForTimeout(600);
  const i = await page.locator(".ordem .indicador").boundingBox();
  const r = await rotulo.boundingBox();
  expect(Math.abs((i?.x ?? -999) - (r?.x ?? 999))).toBeLessThan(4);
  // E encolhe de novo: some a trilha.
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(opcoes).not.toHaveClass(/com-indicador/);
});

test("filtrar não repete a entrada (card-pop) dos cards", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("form[data-filtros]")).toBeVisible();
  await page.waitForTimeout(1800); // entrada em cascata termina (atraso máx. ~420 ms + 600 ms)
  const rodando = () =>
    page.locator("[data-lista] .card").evaluateAll(
      (els) => els.flatMap((el) => el.getAnimations().filter((a) => ((a as CSSAnimation).animationName ?? "").includes("card-pop"))).length,
    );
  expect(await rodando()).toBe(0);
  await page.getByRole("checkbox", { name: "Frete grátis" }).check();
  await page.waitForTimeout(50);
  expect(await rodando()).toBe(0);
  await page.getByRole("checkbox", { name: "Frete grátis" }).uncheck();
  await page.waitForTimeout(50);
  expect(await rodando()).toBe(0);
});

test("filtro marcado vira pílula amarela (--destaque)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox", { name: "Frete grátis" }).check();
  const pilula = page.locator("label.pilula", { hasText: "Frete grátis" });
  await page.waitForTimeout(600);
  const esperado = await page.evaluate(() => {
    const sonda = document.createElement("span");
    sonda.style.backgroundColor = "var(--destaque)";
    document.body.append(sonda);
    const cor = getComputedStyle(sonda).backgroundColor;
    sonda.remove();
    return cor;
  });
  await expect(pilula).toHaveCSS("background-color", esperado);
  await expect(pilula).toHaveCSS("color", "rgb(26, 27, 30)");
});

test("filtro marcado mostra uma marca além da cor; o desmarcado não", async ({ page }) => {
  await page.goto("/");
  const marca = (texto: string) =>
    page.locator("label.pilula", { hasText: texto }).evaluate((el) => getComputedStyle(el, "::before").content);
  expect(await marca("Frete grátis")).toBe("none");
  await page.getByRole("checkbox", { name: "Frete grátis" }).check();
  expect(await marca("Frete grátis")).toContain("✓");
  expect(await marca("Loja oficial")).toBe("none");
});

test("a marca do filtro não entra no nome acessível", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox", { name: "Frete grátis", exact: true }).check();
  await expect(page.getByRole("checkbox", { name: "Frete grátis", exact: true })).toBeChecked();
});

test("sem vazio gigante a 1920px", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  const contido = await page.locator("main .contido").first().boundingBox();
  expect(contido?.width ?? 9999).toBeLessThanOrEqual(120 * 16 + 1);
  const destaque = await page.locator(".destaque").boundingBox();
  expect(destaque?.height ?? 9999).toBeLessThan(260);
  const alturas = await page.locator(".card .foto").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(alturas.length).toBeGreaterThan(0);
  for (const h of alturas) expect(h).toBeLessThanOrEqual(260);
});

test("destaque fica em uma faixa", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  // Texto à esquerda e o ícone da categoria à direita, na mesma faixa.
  const texto = await page.locator(".destaque .texto").boundingBox();
  const ilu = await page.locator(".destaque .ilu").boundingBox();
  expect(Math.abs((texto?.y ?? 0) + (texto?.height ?? 0) / 2 - ((ilu?.y ?? 999) + (ilu?.height ?? 0) / 2))).toBeLessThan(40);
  expect(ilu?.x ?? 0).toBeGreaterThan((texto?.x ?? 0) + (texto?.width ?? 0));
  await expect(page.locator(".destaque")).toHaveCSS("border-top-left-radius", "22px");
});

test("gráfico do histórico não cresce sem limite a 1920px", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  const href = await page.locator(".card .titulo a").first().getAttribute("href");
  await page.goto(href ?? "/");
  const caixa = await page.locator("figure svg").first().boundingBox();
  expect(caixa?.height ?? 9999).toBeLessThanOrEqual(321);
});

test("gráfico a 1920px usa a largura do contêiner limitada, sem encolher dentro do svg", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.goto((await page.locator(".card .titulo a").first().getAttribute("href")) ?? "/");
  const svg = await page.locator("figure svg").first().boundingBox();
  // O desenho preenche o svg inteiro (proporção 600x240): sem faixas laterais vazias.
  expect(Math.abs((svg?.width ?? 0) / (svg?.height ?? 1) - 600 / 240)).toBeLessThan(0.05);
});

test("a legenda do preço típico fica embaixo do gráfico, sem texto dentro do svg", async ({ page }) => {
  await page.goto("/");
  await page.goto((await page.locator(".card .titulo a").first().getAttribute("href")) ?? "/");
  await expect(page.locator("figure svg text", { hasText: /típico/i })).toHaveCount(0);
  const legenda = await page.locator("figure .legenda").boundingBox();
  const svg = await page.locator("figure svg").boundingBox();
  expect(legenda?.y ?? 0).toBeGreaterThanOrEqual((svg?.y ?? 0) + (svg?.height ?? 0) - 1);
});

test("oferta a 1920px: sem bloco vazio embaixo da foto", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.goto((await page.locator(".card .titulo a").first().getAttribute("href")) ?? "/");
  const foto = await page.locator(".topo .foto").boundingBox();
  const info = await page.locator(".topo .info").boundingBox();
  expect(Math.abs((foto?.height ?? 0) - (info?.height ?? 999))).toBeLessThan(8);
});

test.describe("ajustes depois do visual animado", () => {
  test("preço sem espaço extra: o número animado alinha pelo topo e a linha não cresce", async ({ page }) => {
    await page.goto("/");
    const numero = page.locator(".card .numero").first();
    await expect(numero).toHaveCSS("vertical-align", "top");
    const p = await page.locator(".card .preco").first().boundingBox();
    const n = await numero.boundingBox();
    expect((p?.height ?? 999) - (n?.height ?? 0)).toBeLessThan(1.5);
  });

  test("selo visível cabe em uma linha no card e a frase completa segue no DOM e no title", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    const selo = page.locator(".card .selo-bom").first();
    const curto = selo.locator(".selo-curto");
    await expect(curto).toBeVisible();
    await expect(curto).toHaveText(/^−\d+% · menor em 60 dias$/);
    const altura = await curto.evaluate((el) => ({ h: el.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(el).lineHeight) }));
    expect(altura.h).toBeLessThan(altura.lh * 1.5);
    await expect(selo.locator(".so-leitor")).toHaveText(/^Menor preço em 60 dias, \d+% abaixo do típico$/);
    await expect(selo).toHaveAttribute("title", /^Menor preço em 60 dias, \d+% abaixo do típico$/);
  });

  test("Caiu agora fora da vitrine Despencou agora e dentro de Todas as ofertas", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('[data-vitrine="h-despencou"] .caiu')).toHaveCount(0);
    expect(await page.locator('[data-vitrine="h-despencou"] .card').count()).toBeGreaterThan(0);
    expect(await page.locator("[data-lista] .caiu").count()).toBeGreaterThan(0);
  });

  test("vitrines da home não repetem produto nem o destaque", async ({ page }) => {
    await page.goto("/");
    const href = (sel: string) => page.locator(sel).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    const a = await href('[data-vitrine="h-despencou"] .titulo a');
    const b = await href('[data-vitrine="h-menor"] .titulo a');
    const g = await href('[data-vitrine="h-gamer"] .titulo a');
    expect(g.filter((x) => a.includes(x) || b.includes(x))).toEqual([]);
    expect(g).not.toContain((await href("a.destaque-corpo"))[0]);
    const d = await href("a.destaque-corpo");
    expect(a.filter((x) => b.includes(x))).toEqual([]);
    expect(a).not.toContain(d[0]);
    expect(b).not.toContain(d[0]);
  });

  test.describe("navegação no celular", () => {
    test.use({ viewport: { width: 375, height: 800 } });
    test("a 375px a navegação é a barra de baixo, sem botão Menu, com alvos de 44px e a busca na segunda linha", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("details.menu")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
      const nav = page.getByRole("navigation", { name: "Principal" });
      await expect(nav).toBeVisible();
      await expect(nav).toHaveCSS("position", "fixed");
      for (const l of await nav.getByRole("link").all()) expect((await l.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      const marca = await page.locator(".marca").boundingBox();
      const busca = await page.locator("form[data-busca]").boundingBox();
      expect(busca?.y ?? 0).toBeGreaterThanOrEqual((marca?.y ?? 0) + (marca?.height ?? 999) - 1);
    });
    test("a barra de baixo abre as páginas pelo teclado", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: /^Cupons/ }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/cupons$/);
    });
  });

  test("a 1280px os links com ícone ficam na linha do cabeçalho e não há botão Menu", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.locator("details.menu")).toHaveCount(0);
    const nav = page.getByRole("navigation", { name: "Principal" });
    await expect(nav).toBeVisible();
    const marca = await page.locator(".marca").boundingBox();
    const link = nav.getByRole("link", { name: /^Cupons/ });
    const caixa = await link.boundingBox();
    expect(Math.abs((caixa?.y ?? 0) + (caixa?.height ?? 0) / 2 - ((marca?.y ?? 999) + (marca?.height ?? 0) / 2))).toBeLessThan(12);
    await expect(link.locator("svg")).toBeVisible();
  });

  test("a inclinação do card segue o ponteiro depois de rolar a página (retângulo recalculado)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    const card = page.locator("[data-lista] .card").first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("transform", "none", { timeout: 5000 });
    const caixa = (await card.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(caixa.x + caixa.width * 0.5, caixa.y + 20);
    const rotX = () =>
      card.evaluate((el) => {
        const t = getComputedStyle(el).transform;
        return t.startsWith("matrix3d(") ? Number(t.slice(9, -1).split(",")[6]) : 0;
      });
    await expect.poll(async () => Math.abs(await rotX())).toBeGreaterThan(0.05);
    const antes = Math.abs(await rotX());
    // Rola 150px com o ponteiro parado: o ponteiro passa para mais baixo no card.
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(400);
    await page.mouse.move(caixa.x + caixa.width * 0.5, caixa.y + 20, { steps: 2 });
    await expect.poll(async () => Math.abs(await rotX()), { timeout: 3000 }).toBeLessThan(antes * 0.6);
  });
});
