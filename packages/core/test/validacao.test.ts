import { describe, expect, test } from "vitest";
import { DOMINIOS_IMAGEM, DOMINIOS_PERMITIDOS, imagemPermitida, linkPermitido, validarOferta, type OfertaColetada } from "../src/index";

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
  test("aceita domínio listado; Shopee só aceita os hosts exatos", () => {
    expect(validarOferta(com({ link: "https://s.shopee.com.br/abc" })).ok).toBe(true);
    expect(validarOferta(com({ link: "https://www.shopee.com.br/abc" })).ok).toBe(false); // Shopee: só hosts exatos (B6)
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

describe("validarOferta: imagem (M1)", () => {
  const imagem = (loja: OfertaColetada["loja"], url: string | null, link?: string) => {
    const r = validarOferta(com({ loja, imagem: url, link: link ?? base.link }));
    if (!r.ok) throw new Error(r.rejeicao.motivo);
    return r.oferta.imagem;
  };
  const ML = "https://www.mercadolivre.com.br/p/1";

  test("aceita https no CDN de imagem da própria loja", () => {
    expect(imagem("shopee", "https://down-br.img.susercontent.com/file/abc")).toBe("https://down-br.img.susercontent.com/file/abc");
    expect(imagem("mercadolivre", "https://http2.mlstatic.com/D_NQ_123.jpg", ML)).toBe("https://http2.mlstatic.com/D_NQ_123.jpg");
    expect(imagem("exemplo", "https://example.com/a.jpg", "https://example.com/a")).toBe("https://example.com/a.jpg");
  });
  test("null continua null", () => {
    expect(imagem("shopee", null)).toBeNull();
  });
  test.each([
    ["http", "http://down-br.img.susercontent.com/a.jpg"],
    ["domínio de rastreamento", "https://tracker.evil/p.gif"],
    ["domínio parecido", "https://susercontent.com.evil.com/a.jpg"],
    ["CDN de outra loja", "https://http2.mlstatic.com/a.jpg"],
    ["javascript:", "javascript:alert(1)"],
    ["data:", "data:image/png;base64,AAAA"],
    ["não é URL", "foto.jpg"],
    ["acima de 500 caracteres", "https://down-br.img.susercontent.com/" + "a".repeat(500)],
  ])("imagem inválida (%s) vira null e a oferta continua", (_n, url) => {
    expect(imagem("shopee", url)).toBeNull();
  });
  test("DOMINIOS_IMAGEM tem uma lista por loja", () => {
    expect(Object.keys(DOMINIOS_IMAGEM).sort()).toEqual(Object.keys(DOMINIOS_PERMITIDOS).sort());
    expect(DOMINIOS_IMAGEM.exemplo).toEqual(["example.com"]);
  });
  test("imagemPermitida e linkPermitido são exportadas", () => {
    expect(imagemPermitida("shopee", "https://cf.susercontent.com/x")).toBe(true);
    expect(imagemPermitida("shopee", "https://example.com/x")).toBe(false);
    expect(linkPermitido("shopee", "https://shopee.com.br/x")).toBe(true);
    expect(linkPermitido("shopee", "javascript:alert(1)")).toBe(false);
  });
  test("loja desconhecida (ex.: __proto__ vindo do banco) não quebra e é recusada", () => {
    const loja = "__proto__" as OfertaColetada["loja"];
    expect(linkPermitido(loja, "https://shopee.com.br/x")).toBe(false);
    expect(imagemPermitida(loja, "https://cf.susercontent.com/x")).toBe(false);
  });
});

describe("validarOferta: limites de tamanho (B2)", () => {
  test("categoria: mesma limpeza do título, cortada em 60", () => {
    const r = validarOferta(com({ categoria: "  Casa\u0000 e\t\nCozinha  " + "x".repeat(100) }));
    expect(r.ok && r.oferta.categoria.length).toBe(60);
    expect(r.ok && r.oferta.categoria.startsWith("Casa e Cozinha x")).toBe(true);
  });
  test("categoria curta é só limpa", () => {
    const r = validarOferta(com({ categoria: " Games\n" }));
    expect(r.ok && r.oferta.categoria).toBe("Games");
  });
  test("idNaLoja acima de 100 caracteres é rejeitado", () => {
    expect(motivo(com({ idNaLoja: "1".repeat(100) }))).toBeNull();
    expect(motivo(com({ idNaLoja: "1".repeat(101) }))).toContain("id na loja");
  });
  test("link acima de 500 caracteres é rejeitado", () => {
    const prefixo = "https://shopee.com.br/";
    expect(motivo(com({ link: prefixo + "a".repeat(500 - prefixo.length) }))).toBeNull();
    expect(motivo(com({ link: prefixo + "a".repeat(501 - prefixo.length) }))).toContain("link");
  });
});
