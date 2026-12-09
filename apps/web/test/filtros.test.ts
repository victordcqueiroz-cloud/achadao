import { describe, expect, it } from "vitest";
import type { OfertaPublica } from "@achadao/dados";
import { filtrarOrdenar, type FiltrosOfertas } from "../src/lib/filtrar";

const o = (slug: string, p: Partial<OfertaPublica> = {}): OfertaPublica => ({
  slug,
  titulo: slug,
  categoria: "Áudio",
  categoriaSlug: "audio",
  loja: "Loja",
  preco: 100,
  precoDe: null,
  frete: 0,
  imagem: null,
  link: "https://loja.test/p",
  disponivel: true,
  vendedorOficial: false,
  selo: { selo: "normal", descontoReal: 0, precoTipico: 100 },
  ultimaConferencia: "2026-12-05T12:00:00.000Z",
  historico: [],
  ...p,
});
const sel = (descontoReal: number | null) => ({ selo: "normal" as const, descontoReal, precoTipico: 100 });
const base: FiltrosOfertas = { freteGratis: false, oficial: false, esconderEsgotados: false, ordem: "real" };
const slugs = (l: OfertaPublica[]) => l.map((x) => x.slug);

describe("frete desconhecido (null)", () => {
  const nulo = o("n", { preco: 40, frete: null });
  it("não é frete grátis", () => {
    expect(slugs(filtrarOrdenar([nulo, o("g", { frete: 0 })], { ...base, freteGratis: true }))).toEqual(["g"]);
  });
  it("na ordem menor conta como 0 de frete, sem NaN", () => {
    expect(slugs(filtrarOrdenar([o("a", { preco: 50, frete: 0 }), nulo, o("b", { preco: 30, frete: 20 })], { ...base, ordem: "menor" }))).toEqual(["n", "a", "b"]);
  });
});

const lista = [
  o("a", { preco: 100, frete: 20, selo: sel(10), ultimaConferencia: "2026-12-01T00:00:00.000Z" }),
  o("b", { preco: 90, frete: 0, selo: sel(30), vendedorOficial: true, ultimaConferencia: "2026-12-03T00:00:00.000Z" }),
  o("c", { preco: 50, frete: 0, selo: sel(50), disponivel: false, ultimaConferencia: "2026-12-05T00:00:00.000Z" }),
  o("d", { preco: 60, frete: 35, selo: sel(null), vendedorOficial: true, ultimaConferencia: "2026-12-04T00:00:00.000Z" }),
];

describe("filtrarOrdenar", () => {
  it("ordem real: maior desconto real primeiro, nulo por último, esgotado no fim", () => {
    expect(slugs(filtrarOrdenar(lista, base))).toEqual(["b", "a", "d", "c"]);
  });
  it("ordem menor: menor preço total (preço + frete), esgotado no fim", () => {
    expect(slugs(filtrarOrdenar(lista, { ...base, ordem: "menor" }))).toEqual(["b", "d", "a", "c"]);
  });
  it("ordem recente: conferida mais recentemente primeiro, esgotado no fim", () => {
    expect(slugs(filtrarOrdenar(lista, { ...base, ordem: "recente" }))).toEqual(["d", "b", "a", "c"]);
  });
  it("freteGratis mantém só frete 0", () => {
    expect(slugs(filtrarOrdenar(lista, { ...base, freteGratis: true }))).toEqual(["b", "c"]);
  });
  it("oficial mantém só vendedor oficial", () => {
    expect(slugs(filtrarOrdenar(lista, { ...base, oficial: true }))).toEqual(["b", "d"]);
  });
  it("esconderEsgotados remove indisponíveis", () => {
    expect(slugs(filtrarOrdenar(lista, { ...base, esconderEsgotados: true }))).toEqual(["b", "a", "d"]);
  });
  it("combina filtros", () => {
    expect(slugs(filtrarOrdenar(lista, { ...base, freteGratis: true, esconderEsgotados: true }))).toEqual(["b"]);
  });
  it("indisponível fica no fim em todas as ordens", () => {
    for (const ordem of ["real", "menor", "recente"] as const) {
      expect(filtrarOrdenar(lista, { ...base, ordem }).at(-1)?.slug).toBe("c");
    }
  });
  it("não altera a lista original e é estável em empate", () => {
    const copia = [...lista];
    filtrarOrdenar(lista, base);
    expect(lista).toEqual(copia);
    const empate = [o("x", { selo: sel(5) }), o("y", { selo: sel(5) }), o("z", { selo: sel(5) })];
    expect(slugs(filtrarOrdenar(empate, base))).toEqual(["x", "y", "z"]);
  });
});

import { buscar } from "../src/lib/busca";

describe("buscar", () => {
  const indice = [
    { slug: "a", titulo: "Caixa de Som Bluetooth", categoria: "Eletrônicos", loja: "Exemplo", preco: 100 },
    { slug: "b", titulo: "Fone de Ouvido", categoria: "Áudio", loja: "Outra", preco: 50 },
  ];
  it("ignora acento e maiúsculas e exige todas as palavras", () => {
    expect(buscar(indice, "eletronicos som").map((i) => i.slug)).toEqual(["a"]);
    expect(buscar(indice, "AUDIO fone").map((i) => i.slug)).toEqual(["b"]);
    expect(buscar(indice, "som fone")).toEqual([]);
  });
  it("termo vazio não devolve nada e respeita o limite", () => {
    expect(buscar(indice, "   ")).toEqual([]);
    expect(buscar(indice, "e", 1)).toHaveLength(1);
  });
});
