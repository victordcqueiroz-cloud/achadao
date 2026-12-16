import { describe, expect, it } from "vitest";
import type { OfertaPublica } from "@achadao/dados";
import { filtrarOrdenar, intercalarCategorias, type FiltrosOfertas } from "../src/lib/filtrar";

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
const sel = (descontoReal: number | null, selo: "normal" | "menor_preco" = "normal") => ({ selo, descontoReal, precoTipico: 100 });
const base: FiltrosOfertas = { freteGratis: false, oficial: false, esconderEsgotados: false, menor60: false, lojas: new Set(), ordem: "real" };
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
  it("menor60 deixa só selo menor_preco", () => {
    const l = [o("a", { selo: sel(10, "menor_preco") }), o("b", { selo: sel(20) }), o("c", { selo: sel(5, "menor_preco") })];
    expect(slugs(filtrarOrdenar(l, { ...base, menor60: true }))).toEqual(["a", "c"]);
  });
  it("lojas filtra por loja e vazio = todas", () => {
    const l = [o("a", { loja: "shopee" }), o("b", { loja: "mercadolivre" }), o("c", { loja: "shopee" })];
    expect(slugs(filtrarOrdenar(l, base))).toEqual(["a", "b", "c"]);
    expect(slugs(filtrarOrdenar(l, { ...base, lojas: new Set(["shopee"]) }))).toEqual(["a", "c"]);
    expect(slugs(filtrarOrdenar(l, { ...base, lojas: new Set(["shopee", "mercadolivre"]) }))).toEqual(["a", "b", "c"]);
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

describe("intercalarCategorias", () => {
  it("alterna as categorias e mantém a ordem dentro de cada uma", () => {
    const o = (slug: string, categoriaSlug: string) => ({ slug, categoriaSlug });
    const lista = [o("a1", "a"), o("a2", "a"), o("a3", "a"), o("b1", "b"), o("c1", "c"), o("c2", "c")];
    expect(intercalarCategorias(lista).map((x) => x.slug)).toEqual(["a1", "b1", "c1", "a2", "c2", "a3"]);
  });
});
