import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import FaixaQuedas from "../src/componentes/FaixaQuedas.astro";
import Cupons from "../src/pages/cupons.astro";
import Inicio from "../src/pages/index.astro";
import { GET } from "../src/pages/busca.json";
import { formatarPreco } from "../src/lib/formato";
import Categoria from "../src/pages/categoria/[slug].astro";
import { snapshot } from "../src/dados";

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
});

describe("FaixaQuedas", () => {
  const quedas = [
    { slug: "a", titulo: "SSD 1 TB", preco: 349, queda: 12 },
    { slug: "b", titulo: "Sem queda", preco: 10, queda: 0 },
  ];
  it("ignora queda 0, linka a oferta e duplica a lista só para o loop (aria-hidden, tabindex -1)", async () => {
    const html = await c.renderToString(FaixaQuedas, { props: { quedas } });
    expect(html).not.toContain("Sem queda");
    expect(html).toContain(`SSD 1 TB: ${formatarPreco(349)}, 12% abaixo do preço típico`);
    expect(html.match(/href="\/oferta\/a"/g)).toHaveLength(2);
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/tabindex="-1"/g)).toHaveLength(1);
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("Pausar faixa");
  });
  it("some quando não há quedas", async () => {
    expect((await c.renderToString(FaixaQuedas, { props: { quedas: [quedas[1]!] } })).trim()).not.toContain("data-faixa");
    expect((await c.renderToString(FaixaQuedas, { props: { quedas: [] } })).trim()).not.toContain("data-faixa");
  });
});

describe("páginas", () => {
  it("cupons tem estado vazio útil", async () => {
    const html = await c.renderToString(Cupons);
    expect(html).toContain("Ainda não há cupons");
  });
  it("início lista ofertas do snapshot e não tem style inline", async () => {
    const html = await c.renderToString(Inicio);
    expect(html).toContain("data-lista");
    expect(html).toContain(`/oferta/${snapshot.ofertas[0]!.slug}`);
    expect(html).not.toMatch(/\sstyle=/);
  });
  it("busca.json traz só os campos do índice", async () => {
    const dados = (await (GET({} as never) as Response).json()) as Record<string, unknown>[];
    expect(dados).toHaveLength(snapshot.ofertas.length);
    expect(Object.keys(dados[0]!).sort()).toEqual(["categoria", "loja", "preco", "slug", "titulo"]);
    // nome de exibição da loja, nunca o id cru
    expect(new Set(dados.map((d) => d["loja"]))).toEqual(new Set(["Loja de exemplo"]));
  });
});

import ListaOfertas from "../src/componentes/ListaOfertas.astro";

describe("ListaOfertas", () => {
  it("renderiza esgotadas no fim, mesmo vindo primeiro no snapshot", async () => {
    const base = snapshot.ofertas[0]!;
    const esgotada = { ...base, slug: "esgotada-1", disponivel: false, selo: { ...base.selo, descontoReal: 99 } };
    const ok = { ...base, slug: "ok-1", disponivel: true, selo: { ...base.selo, descontoReal: 1 } };
    const html = await c.renderToString(ListaOfertas, { props: { ofertas: [esgotada, ok] } });
    expect(html.indexOf('data-oferta="ok-1"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-oferta="ok-1"')).toBeLessThan(html.indexOf('data-oferta="esgotada-1"'));
  });
});

describe("vitrines da home", () => {
  const secao = (html: string, id: string) => {
    const ini = html.indexOf(`aria-labelledby="${id}"`);
    expect(ini, id).toBeGreaterThan(-1);
    return html.slice(ini, html.indexOf("</section>", ini));
  };
  const slugs = (trecho: string) => [...new Set([...trecho.matchAll(/href="\/oferta\/([^"]+)"/g)].map((m) => m[1]!))];

  it("o snapshot de exemplo tem dados para as duas vitrines", () => {
    expect(snapshot.quedas.length).toBeGreaterThanOrEqual(3);
    expect(snapshot.ofertas.filter((o) => o.disponivel && o.selo.selo === "menor_preco").length).toBeGreaterThanOrEqual(3);
  });

  it("Despencou agora mostra só ofertas honestas (nunca maquiado nem formação)", async () => {
    const html = await c.renderToString(Inicio);
    const lista = slugs(secao(html, "h-despencou"));
    expect(lista.length).toBeGreaterThan(0);
    const porSlug = new Map(snapshot.ofertas.map((o) => [o.slug, o]));
    for (const s of lista) expect(["menor_preco", "normal"], s).toContain(porSlug.get(s)!.selo.selo);
  });

  it("Menor preço em 60 dias mostra só ofertas com esse selo", async () => {
    const html = await c.renderToString(Inicio);
    const lista = slugs(secao(html, "h-menor"));
    expect(lista.length).toBeGreaterThan(0);
    const porSlug = new Map(snapshot.ofertas.map((o) => [o.slug, o]));
    for (const s of lista) expect(porSlug.get(s)!.selo.selo, s).toBe("menor_preco");
  });

  it("a faixa de quedas não traz ofertas maquiadas", async () => {
    const maquiada = snapshot.ofertas.find((o) => o.selo.selo === "maquiado")!;
    expect(maquiada).toBeDefined();
    const html = await c.renderToString(Inicio);
    const faixa = html.slice(html.indexOf("data-faixa"), html.indexOf("</section>", html.indexOf("data-faixa")));
    expect(faixa).not.toContain(maquiada.slug);
  });
});

describe("ajustes: sem repetição e Caiu agora nas listas certas", () => {
  const secao = (html: string, id: string) => {
    const ini = html.indexOf(`aria-labelledby="${id}"`);
    expect(ini, id).toBeGreaterThan(-1);
    return html.slice(ini, html.indexOf("</section>", ini));
  };
  const slugs = (trecho: string) => [...new Set([...trecho.matchAll(/href="\/oferta\/([^"]+)"/g)].map((m) => m[1]!))];
  const quedasSlugs = new Set(snapshot.quedas.filter((q) => q.queda > 0).map((q) => q.slug));
  const porSlug = new Map(snapshot.ofertas.map((o) => [o.slug, o]));

  it("Despencou agora e Menor preço em 60 dias nunca repetem o mesmo produto", async () => {
    const html = await c.renderToString(Inicio);
    const a = slugs(secao(html, "h-despencou"));
    const b = slugs(secao(html, "h-menor"));
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    expect(a.filter((s) => b.includes(s))).toEqual([]);
  });

  it("o produto do destaque não aparece nas vitrines", async () => {
    const html = await c.renderToString(Inicio);
    const destaque = slugs(secao(html, "h-destaque"));
    expect(destaque).toHaveLength(1);
    for (const id of ["h-despencou", "h-menor"]) expect(slugs(secao(html, id)), id).not.toContain(destaque[0]);
  });

  it("a faixa de quedas continua mostrando todas as quedas", async () => {
    const html = await c.renderToString(Inicio);
    const faixa = html.slice(html.indexOf("data-faixa"), html.indexOf("</section>", html.indexOf("data-faixa")));
    for (const s of quedasSlugs) expect(faixa, s).toContain(s);
  });

  it("Caiu agora não aparece na vitrine Despencou agora, onde o título já diz isso", async () => {
    const html = await c.renderToString(Inicio);
    expect(secao(html, "h-despencou")).not.toContain("Caiu agora");
  });

  const cardsComCaiu = (trecho: string) =>
    [...trecho.matchAll(/<article class="card[\s\S]*?<\/article>/g)]
      .map((m) => m[0])
      .filter((card) => card.includes("Caiu agora"))
      .map((card) => /href="\/oferta\/([^"]+)"/.exec(card)![1]!);

  it("Todas as ofertas marca Caiu agora só nas quedas honestas", async () => {
    const html = await c.renderToString(Inicio);
    const marcados = cardsComCaiu(secao(html, "h-ofertas"));
    const esperados = [...quedasSlugs].filter((s) => ["menor_preco", "normal"].includes(porSlug.get(s)!.selo.selo));
    expect(esperados.length).toBeGreaterThan(0);
    expect(marcados.sort()).toEqual(esperados.sort());
    for (const s of marcados) expect(["maquiado", "formacao"]).not.toContain(porSlug.get(s)!.selo.selo);
  });

  it("Menor preço em 60 dias marca Caiu agora nas quedas que aparecem lá", async () => {
    const html = await c.renderToString(Inicio);
    const trecho = secao(html, "h-menor");
    expect(cardsComCaiu(trecho).sort()).toEqual(slugs(trecho).filter((s) => quedasSlugs.has(s)).sort());
  });

  it("páginas de categoria marcam Caiu agora nas quedas", async () => {
    const html = await c.renderToString(Categoria, { props: { nome: "Todas", ofertas: snapshot.ofertas } });
    expect(cardsComCaiu(html).length).toBeGreaterThan(0);
    for (const s of cardsComCaiu(html)) expect(quedasSlugs.has(s), s).toBe(true);
  });
});
