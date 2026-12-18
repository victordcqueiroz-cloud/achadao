import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { OfertaPublica, Snapshot } from "@achadao/dados";

// Snapshot fixo, montado aqui: estes testes não dependem do que o gerador de exemplo produz no dia.
const guarda = vi.hoisted(() => ({ atual: null as unknown }));
vi.mock("../src/dados", () => ({
  get snapshot() {
    return guarda.atual;
  },
  demonstracao: true,
}));

import IconeCategoria from "../src/componentes/IconeCategoria.astro";
import Categoria from "../src/pages/categoria/[slug].astro";
import Inicio from "../src/pages/index.astro";

const oferta = (slug: string, categoria: string, categoriaSlug: string): OfertaPublica => ({
  slug,
  titulo: `Produto ${slug}`,
  categoria,
  categoriaSlug,
  loja: "shopee",
  preco: 100,
  precoDe: 150,
  frete: 0,
  imagem: null,
  link: "https://loja.test/p",
  disponivel: true,
  vendedorOficial: false,
  selo: { selo: "normal", descontoReal: 0, precoTipico: 100 },
  ultimaConferencia: "2026-12-05T18:00:00.000Z",
  historico: [],
});

// Ordem alfabética, como o snapshot de verdade: "Casa" vem antes de "Games", e "Pet" não tem ícone próprio.
const fixo: Snapshot = {
  geradoEm: "2026-12-07T12:00:00.000Z",
  categorias: [
    { slug: "casa", nome: "Casa", total: 3 },
    { slug: "eletronicos", nome: "Eletrônicos", total: 2 },
    { slug: "games", nome: "Games", total: 7 },
    { slug: "pet", nome: "Pet", total: 1 },
  ],
  ofertas: [
    oferta("c1", "Casa", "casa"),
    oferta("e1", "Eletrônicos", "eletronicos"),
    oferta("g1", "Games", "games"),
    oferta("p1", "Pet", "pet"),
  ],
  quedas: [],
} as Snapshot;

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
  guarda.atual = fixo;
});

const SLUGS_CONHECIDOS = ["games", "casa", "celular", "eletronicos", "informatica", "esporte", "moda", "beleza", "cozinha", "escritorio", "livros"];

describe("IconeCategoria", () => {
  it.each(SLUGS_CONHECIDOS)("slug %s gera o próprio ícone, escondido do leitor de tela", async (slug) => {
    const html = await c.renderToString(IconeCategoria, { props: { slug } });
    expect(html).toContain(`data-icone="${slug}"`);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toContain('viewBox="0 0 48 48"');
  });

  it("slug desconhecido gera o ícone genérico de etiqueta", async () => {
    const html = await c.renderToString(IconeCategoria, { props: { slug: "pet" } });
    expect(html).toContain('data-icone="generico"');
    expect(html).not.toContain('data-icone="pet"');
  });

  it("a casa tem telhado, chaminé e fumaça para a animação", async () => {
    const html = await c.renderToString(IconeCategoria, { props: { slug: "casa" } });
    for (const classe of ["teto", "cham", "fumo"]) expect(html, classe).toContain(classe);
  });

  it("nunca usa style= nem script (CSP)", async () => {
    for (const slug of [...SLUGS_CONHECIDOS, "xyz"]) {
      const html = await c.renderToString(IconeCategoria, { props: { slug } });
      expect(html, slug).not.toMatch(/\sstyle=/);
      expect(html, slug).not.toContain("<script");
    }
  });
});

const barra = (html: string) => {
  const ini = html.indexOf('aria-label="Categorias"');
  expect(ini, "barra de categorias").toBeGreaterThan(-1);
  return html.slice(ini, html.indexOf("</nav>", ini));
};
const links = (trecho: string) => [...trecho.matchAll(/<a [^>]*href="(\/categoria\/[^"]+)"[^>]*>/g)].map((m) => ({ href: m[1]!, tag: m[0] }));

describe("barra de categorias", () => {
  it("aparece na home, com o link gamer primeiro", async () => {
    const html = await c.renderToString(Inicio);
    const l = links(barra(html));
    expect(l[0]?.href).toBe("/categoria/games");
    expect(barra(html)).toContain("Achados gamer");
    // games vira só o item gamer: não repete na lista comum.
    expect(l.filter((x) => x.href === "/categoria/games")).toHaveLength(1);
    expect(l.map((x) => x.href)).toEqual(["/categoria/games", "/categoria/casa", "/categoria/eletronicos", "/categoria/pet"]);
  });

  it("mostra o ícone, o nome e a contagem de cada categoria", async () => {
    const t = barra(await c.renderToString(Inicio));
    expect(t).toContain('data-icone="casa"');
    expect(t).toContain('data-icone="generico"');
    expect(t).toContain("Eletrônicos");
    expect(t).toMatch(/Achados gamer[\s\S]*?>7</);
  });

  it("a contagem fala no singular quando há uma só oferta", async () => {
    const t = barra(await c.renderToString(Inicio));
    expect(t).toMatch(/>1<span class="so-leitor[^>]*> oferta<\/span>/);
    expect(t).toMatch(/>7<span class="so-leitor[^>]*> ofertas<\/span>/);
  });

  it("na home nenhum item tem aria-current", async () => {
    expect(barra(await c.renderToString(Inicio))).not.toContain("aria-current");
  });

  it("a seção antiga de pílulas sumiu da home", async () => {
    const html = await c.renderToString(Inicio);
    expect(html).not.toContain('class="categorias');
    expect(html).not.toMatch(/\(\d+\)<\/span>/);
    // O título da barra não é um h2: vem antes do h1 e quebraria a ordem dos títulos.
    expect(html).not.toMatch(/<h2[^>]*>Categorias<\/h2>/);
    expect(html.match(/<p class="cat-titulo[^>]*>Categorias<\/p>/g)).toHaveLength(1);
  });

  it("aparece na página de categoria, com aria-current só no item certo", async () => {
    const html = await c.renderToString(Categoria, {
      props: { nome: "Casa", ofertas: fixo.ofertas.filter((o) => o.categoriaSlug === "casa") },
      params: { slug: "casa" },
    });
    const l = links(barra(html));
    const atuais = l.filter((x) => x.tag.includes('aria-current="page"'));
    expect(atuais.map((x) => x.href)).toEqual(["/categoria/casa"]);
    expect(l[0]?.href).toBe("/categoria/games");
  });

  it("na página games, o item gamer é o que tem aria-current", async () => {
    const html = await c.renderToString(Categoria, {
      props: { nome: "Games", ofertas: fixo.ofertas.filter((o) => o.categoriaSlug === "games") },
      params: { slug: "games" },
    });
    const atuais = links(barra(html)).filter((x) => x.tag.includes('aria-current="page"'));
    expect(atuais.map((x) => x.href)).toEqual(["/categoria/games"]);
  });

  it("sem a categoria games no snapshot, não mostra link para página que não existe", async () => {
    guarda.atual = { ...fixo, categorias: fixo.categorias.filter((x) => x.slug !== "games") };
    try {
      const l = links(barra(await c.renderToString(Inicio)));
      expect(l.map((x) => x.href)).not.toContain("/categoria/games");
      expect(l).toHaveLength(3);
    } finally {
      guarda.atual = fixo;
    }
  });
});

describe("texto da página de categoria", () => {
  it("categoria conhecida: diz o que tem ali e como o preço é conferido, também na descrição", async () => {
    const html = await c.renderToString(Categoria, { params: { slug: "casa" }, props: { nome: "Casa", ofertas: [oferta("c1", "Casa", "casa")] } });
    expect(html).toContain('class="intro"');
    expect(html).toContain("Air fryers, aspiradores robô");
    expect(html).toContain("histórico de 60 dias");
    expect(html).toMatch(/<meta name="description" content="Ofertas de Casa: Air fryers/);
  });

  it("categoria sem texto próprio: só a frase de como o preço é conferido", async () => {
    const html = await c.renderToString(Categoria, { params: { slug: "pet" }, props: { nome: "Pet", ofertas: [oferta("p1", "Pet", "pet")] } });
    expect(html).toContain("histórico de 60 dias");
    expect(html).toContain('content="Ofertas de Pet com histórico de preço e selo de desconto real."');
  });
});
