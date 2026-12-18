import { describe, expect, it } from "vitest";
import { textoRodape } from "../src/lib/rodape";

describe("textoRodape", () => {
  it("só Shopee: não fala de outra loja", () => {
    expect(textoRodape(["shopee", "shopee"])).toBe(
      "Ofertas da Shopee com o histórico de preço de 60 dias, para você saber se o desconto é de verdade.",
    );
  });
  it("duas lojas, com a preposição certa", () => {
    expect(textoRodape(["mercadolivre", "shopee"])).toMatch(/^Ofertas da Shopee e do Mercado Livre com/);
  });
  it("sem loja real: lojas parceiras", () => {
    expect(textoRodape([])).toMatch(/^Ofertas das lojas parceiras com/);
    expect(textoRodape(["exemplo"])).toMatch(/^Ofertas das lojas parceiras com/);
  });
});
