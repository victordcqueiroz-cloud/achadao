import { describe, expect, it } from "vitest";
import { imagemPermitida, linkPermitido } from "../src/validacao";

describe("hosts reais da Shopee", () => {
  it.each([
    "https://s.shopee.com.br/abc123",
    "https://shopee.com.br/product/1/2",
    "https://shope.ee/abc123",
    "https://www.shope.ee/abc123",
  ])("link de afiliado aceito: %s", (url) => {
    expect(linkPermitido("shopee", url)).toBe(true);
  });

  it.each([
    "http://shope.ee/abc",
    "https://shope.ee.golpe.com/abc",
    "https://fakeshope.ee/abc",
    "https://shopee.com.br.golpe.com/x",
    "https://shopee.com/x",
    "https://example.com/x",
    "javascript:alert(1)",
  ])("link recusado: %s", (url) => {
    expect(linkPermitido("shopee", url)).toBe(false);
  });

  it.each([
    "https://down-br.img.susercontent.com/file/abc",
    "https://cf.shopee.com.br/file/abc",
    "https://cf.shopee.com.br/file/abc_tn",
  ])("imagem aceita: %s", (url) => {
    expect(imagemPermitida("shopee", url)).toBe(true);
  });

  it.each([
    "http://cf.shopee.com.br/file/abc",
    "https://cf.shopee.com.br.golpe.com/file/abc",
    "https://shopee.com.br/file/abc", // página da loja, não é CDN de imagem
    "https://s.shopee.com.br/img.png",
    "https://shope.ee/img.png",
    "https://tracker.evil/p.gif",
  ])("imagem recusada: %s", (url) => {
    expect(imagemPermitida("shopee", url)).toBe(false);
  });
});
