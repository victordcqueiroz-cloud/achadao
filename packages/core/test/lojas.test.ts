import { describe, expect, it } from "vitest";
import { LOJAS, naLoja, nomeLoja } from "../src/index";

describe("lojas", () => {
  it("nome de exibição e preposição de cada loja", () => {
    expect(LOJAS).toEqual({
      shopee: { nome: "Shopee", preposicao: "na" },
      mercadolivre: { nome: "Mercado Livre", preposicao: "no" },
      exemplo: { nome: "Loja de exemplo", preposicao: "na" },
    });
  });
  it("nomeLoja e naLoja", () => {
    expect(nomeLoja("mercadolivre")).toBe("Mercado Livre");
    expect(naLoja("shopee")).toBe("na Shopee");
    expect(naLoja("mercadolivre")).toBe("no Mercado Livre");
    expect(naLoja("exemplo")).toBe("na Loja de exemplo");
  });
  it("loja desconhecida nunca mostra o id cru", () => {
    expect(nomeLoja("lojax")).toBe("Loja parceira");
    expect(naLoja("lojax")).toBe("na Loja parceira");
  });
});
