import { describe, expect, test } from "vitest";
import { DOMINIOS_PERMITIDOS, validarOferta, type OfertaColetada } from "../src/index";

const base: OfertaColetada = {
  loja: "shopee",
  idNaLoja: "1",
  titulo: "Fone Bluetooth",
  categoria: "eletronicos",
  preco: 50,
  precoDe: 80,
  frete: 0,
  imagem: null,
  link: "https://shopee.com.br/p/1",
  disponivel: true,
  vendedorOficial: false,
};
const com = (p: Partial<OfertaColetada>): OfertaColetada => ({ ...base, ...p });
const motivo = (o: OfertaColetada) => {
  const r = validarOferta(o);
  return r.ok ? null : r.rejeicao.motivo;
};

describe("validarOferta", () => {
  test("aceita oferta válida", () => {
    const r = validarOferta(base);
    expect(r).toEqual({ ok: true, oferta: base });
  });
  test.each([0, -1, NaN, Infinity])("rejeita preço %s", (p) => {
    expect(motivo(com({ preco: p }))).toContain("preço inválido");
  });
  test("rejeita precoDe inválido, aceita null", () => {
    expect(motivo(com({ precoDe: -5 }))).toContain("preço de");
    expect(motivo(com({ precoDe: NaN }))).toContain("preço de");
    expect(validarOferta(com({ precoDe: null })).ok).toBe(true);
  });
  test("rejeita frete inválido", () => {
    expect(motivo(com({ frete: -1 }))).toContain("frete");
    expect(motivo(com({ frete: Infinity }))).toContain("frete");
  });
  test("rejeita título vazio ou só espaços", () => {
    expect(motivo(com({ titulo: "" }))).toContain("título");
    expect(motivo(com({ titulo: "  \t\n " }))).toContain("título");
  });
  test("rejeição leva o idNaLoja", () => {
    const r = validarOferta(com({ idNaLoja: "xyz", preco: 0 }));
    expect(r.ok === false && r.rejeicao.idNaLoja).toBe("xyz");
  });
  test("rejeita http, domínio fora da lista e javascript:", () => {
    expect(motivo(com({ link: "http://shopee.com.br/x" }))).toContain("link");
    expect(motivo(com({ link: "https://shopee.com.br.golpe.com/x" }))).toContain("link");
    expect(motivo(com({ link: "javascript:alert(1)" }))).toContain("link");
    expect(motivo(com({ link: "não é url" }))).toContain("link");
  });
  test("aceita domínio listado e subdomínio", () => {
    expect(validarOferta(com({ link: "https://s.shopee.com.br/abc" })).ok).toBe(true);
    expect(validarOferta(com({ link: "https://www.shopee.com.br/abc" })).ok).toBe(true);
  });
  test("domínio é por loja", () => {
    expect(motivo(com({ loja: "mercadolivre" }))).toContain("link");
    expect(DOMINIOS_PERMITIDOS.exemplo).toEqual(["example.com"]);
  });
  test("limpa título: controle, espaços duplicados, 200 chars", () => {
    const r = validarOferta(com({ titulo: "  a\u0000b \u007f  c\n\td " + "x".repeat(300) }));
    expect(r.ok && r.oferta.titulo.length).toBe(200);
    expect(r.ok && r.oferta.titulo.startsWith("ab c d x")).toBe(true);
  });
  test("mantém <script> como texto", () => {
    const r = validarOferta(com({ titulo: "<script>alert(1)</script>" }));
    expect(r.ok && r.oferta.titulo).toBe("<script>alert(1)</script>");
  });
});
