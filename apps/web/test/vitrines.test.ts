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

import Categoria from "../src/pages/categoria/[slug].astro";
import Inicio from "../src/pages/index.astro";

const oferta = (slug: string, selo: OfertaPublica["selo"]): OfertaPublica => ({
  slug,
  titulo: `Produto ${slug}`,
  categoria: "Áudio",
  categoriaSlug: "audio",
  loja: "shopee",
  preco: 100,
  precoDe: 150,
  frete: 0,
  imagem: null,
  link: "https://loja.test/p",
  disponivel: true,
  vendedorOficial: false,
  selo,
  ultimaConferencia: "2026-12-05T18:00:00.000Z",
  historico: [],
});
const menor = (d: number): OfertaPublica["selo"] => ({ selo: "menor_preco", descontoReal: d, precoTipico: 150 });
const normal: OfertaPublica["selo"] = { selo: "normal", descontoReal: 0, precoTipico: 100 };

const queda = (slug: string, q: number) => ({ slug, titulo: `Produto ${slug}`, preco: 100, queda: q });

/** destaque (d) + 4 quedas para Despencou (q1-q4) + q5 (queda além do limite) + m1 (menor sem queda) + maquiada em queda + normal. */
const completo: Snapshot = {
  geradoEm: "2026-12-07T12:00:00.000Z",
  categorias: [{ slug: "audio", nome: "Áudio", total: 9 }],
  ofertas: [
    oferta("d", menor(30)),
    oferta("q1", menor(20)),
    oferta("q2", menor(15)),
    oferta("q3", menor(10)),
    oferta("q4", menor(8)),
    oferta("q5", menor(7)),
    oferta("m1", menor(5)),
    oferta("mq", { selo: "maquiado", descontoReal: 0, precoTipico: 100, motivo: "alta_previa" }),
    oferta("n1", normal),
  ],
  quedas: [queda("d", 30), queda("q1", 20), queda("q2", 15), queda("q3", 10), queda("q4", 8), queda("q5", 7), queda("mq", 6)],
} as Snapshot;

const jogo = (slug: string, selo: OfertaPublica["selo"]): OfertaPublica => ({ ...oferta(slug, selo), titulo: `Headset gamer ${slug}`, categoria: "Games", categoriaSlug: "games" });
const comGames: Snapshot = {
  ...completo,
  categorias: [...completo.categorias, { slug: "games", nome: "Games", total: 4 }],
  ofertas: [...completo.ofertas, jogo("g1", menor(12)), jogo("g2", normal), jogo("gm", { selo: "maquiado", descontoReal: 0, precoTipico: 100, motivo: "alta_previa" } as OfertaPublica["selo"]), { ...jogo("gx", menor(4)), disponivel: false }],
  quedas: [...completo.quedas, queda("g1", 12)],
} as Snapshot;

/** Mais quedas do que cabem num trilho. */
const muitas: Snapshot = {
  ...completo,
  ofertas: Array.from({ length: 13 }, (_, i) => oferta(`z${i}`, menor(40 - i))),
  quedas: Array.from({ length: 13 }, (_, i) => queda(`z${i}`, 40 - i)),
} as Snapshot;

/** Só destaque e quedas: depois da deduplicação "Menor preço em 60 dias" fica sem ninguém. */
const semMenor: Snapshot = {
  ...completo,
  ofertas: completo.ofertas.filter((o) => ["d", "q1", "q2", "q3", "q4", "n1"].includes(o.slug)),
  quedas: completo.quedas.filter((q) => ["d", "q1", "q2", "q3", "q4"].includes(q.slug)),
} as Snapshot;

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
});

const secao = (html: string, id: string) => {
  const ini = html.indexOf(`aria-labelledby="${id}"`);
  expect(ini, id).toBeGreaterThan(-1);
  return html.slice(ini, html.indexOf("</section>", ini));
};
const slugs = (trecho: string) => [...new Set([...trecho.matchAll(/href="\/oferta\/([^"]+)"/g)].map((m) => m[1]!))];
const cardsComCaiu = (trecho: string) =>
  [...trecho.matchAll(/<article class="card[\s\S]*?<\/article>/g)]
    .map((m) => m[0])
    .filter((card) => card.includes("Caiu agora"))
    .map((card) => /href="\/oferta\/([^"]+)"/.exec(card)![1]!);

describe("home com snapshot fixo", () => {
  beforeAll(() => {
    guarda.atual = completo;
  });

  it("destaque, Despencou agora e Menor preço não repetem produto", async () => {
    const html = await c.renderToString(Inicio);
    const destaque = slugs(secao(html, "h-destaque"));
    const a = slugs(secao(html, "h-despencou"));
    const b = slugs(secao(html, "h-menor"));
    expect(destaque).toEqual(["d"]);
    expect(a).toEqual(["q1", "q2", "q3", "q4", "q5"]);
    expect(b).toEqual(["m1"]);
    expect([...destaque, ...a, ...b]).toHaveLength(new Set([...destaque, ...a, ...b]).size);
  });

  it("Menor preço em 60 dias só tem ofertas com esse selo; Despencou nunca maquiado nem formação", async () => {
    const html = await c.renderToString(Inicio);
    const selo = new Map(completo.ofertas.map((o) => [o.slug, o.selo.selo]));
    const menor = slugs(secao(html, "h-menor"));
    const despencou = slugs(secao(html, "h-despencou"));
    expect(menor.length).toBeGreaterThan(0);
    expect(despencou.length).toBeGreaterThan(0);
    for (const s of menor) expect(selo.get(s), s).toBe("menor_preco");
    for (const s of despencou) expect(["menor_preco", "normal"], s).toContain(selo.get(s));
  });

  it("a faixa de quedas continua mostrando todas as quedas", async () => {
    const html = await c.renderToString(Inicio);
    const faixa = html.slice(html.indexOf("data-faixa"), html.indexOf("</section>", html.indexOf("data-faixa")));
    for (const q of completo.quedas) expect(faixa, q.slug).toContain(q.slug);
  });

  it("Caiu agora: nunca em Despencou; em Menor preço só nas quedas; em Todas as ofertas só nas quedas honestas", async () => {
    const html = await c.renderToString(Inicio);
    expect(secao(html, "h-despencou")).not.toContain("Caiu agora");
    expect(cardsComCaiu(secao(html, "h-menor"))).toEqual([]);
    expect(cardsComCaiu(secao(html, "h-ofertas")).sort()).toEqual(["d", "q1", "q2", "q3", "q4", "q5"]);
  });

  it("nunca promove maquiado com Caiu agora, mesmo em queda", async () => {
    const html = await c.renderToString(Inicio);
    expect(cardsComCaiu(html)).not.toContain("mq");
  });

  it("páginas de categoria marcam Caiu agora nas quedas honestas", async () => {
    const html = await c.renderToString(Categoria, { props: { nome: "Áudio", ofertas: completo.ofertas } });
    expect(cardsComCaiu(html).sort()).toEqual(["d", "q1", "q2", "q3", "q4", "q5"]);
  });
});

describe("home quando Menor preço fica vazio depois da deduplicação", () => {
  beforeAll(() => {
    guarda.atual = semMenor;
  });

  it("não mostra a vitrine, não repete produto e não quebra", async () => {
    const html = await c.renderToString(Inicio);
    expect(html).not.toContain('aria-labelledby="h-menor"');
    expect(slugs(secao(html, "h-despencou"))).toEqual(["q1", "q2", "q3", "q4"]);
    expect(slugs(secao(html, "h-destaque"))).toEqual(["d"]);
  });
});

describe("home com bloco Achados gamer", () => {
  it("só entra na vitrine o que o título mostra ser de jogo", async () => {
    guarda.atual = {
      ...comGames,
      ofertas: [...comGames.ofertas, jogo("g3", menor(9)), { ...jogo("enfeite", menor(30)), titulo: "Enfeite de Natal Grinch" }],
    } as Snapshot;
    const html = await c.renderToString(Inicio);
    expect(slugs(secao(html, "h-gamer"))).not.toContain("enfeite");
    expect(secao(html, "h-gamer")).toContain("/busca?q=cadeira%20gamer");
  });

  it("com 2 ou mais games livres mostra o bloco, sem repetir quem já saiu", async () => {
    guarda.atual = {
      ...comGames,
      ofertas: [...comGames.ofertas, jogo("g3", menor(9))],
    } as Snapshot;
    const html = await c.renderToString(Inicio);
    const gamer = slugs(secao(html, "h-gamer"));
    // g1 está em queda (Despencou o leva antes); maquiado e esgotado nunca entram.
    expect(slugs(secao(html, "h-despencou"))).toContain("g1");
    expect(gamer).toEqual(["g3", "g2"]);
    const todos = [...slugs(secao(html, "h-destaque")), ...slugs(secao(html, "h-despencou")), ...gamer, ...slugs(secao(html, "h-menor"))];
    expect(todos).toHaveLength(new Set(todos).size);
  });

  it("com só 1 game livre o bloco não aparece e o game segue disponível para Menor preço", async () => {
    guarda.atual = {
      ...completo,
      categorias: [...completo.categorias, { slug: "games", nome: "Games", total: 1 }],
      ofertas: [...completo.ofertas, jogo("g9", menor(3))],
    } as Snapshot;
    const html = await c.renderToString(Inicio);
    expect(html).not.toContain('aria-labelledby="h-gamer"');
    expect(slugs(secao(html, "h-menor"))).toContain("g9");
  });
});

describe("home com muitas quedas", () => {
  beforeAll(() => {
    guarda.atual = muitas;
  });

  it("o trilho Despencou agora leva no máximo 10 ofertas, com os botões das setas escondidos no HTML", async () => {
    const html = await c.renderToString(Inicio);
    const a = secao(html, "h-despencou");
    expect(slugs(a)).toHaveLength(10);
    expect(a).toMatch(/data-trilho-anterior[^>]*hidden/);
    expect(a).toMatch(/data-trilho-proximo[^>]*hidden/);
  });

  it("a abertura traz o total de ofertas e a hora do snapshot em São Paulo", async () => {
    const html = await c.renderToString(Inicio);
    expect(html).toContain("<h1");
    expect(html).toContain("Achados de hoje");
    expect(html).toContain("caiu <span");
    expect(html).toContain("13 ofertas conferidas");
    expect(html).toContain("Atualizado às");
    expect(html).toContain(">09:00<"); // 12:00 UTC
    expect(html).not.toContain("Ofertas com histórico de preço de verdade");
  });
});
