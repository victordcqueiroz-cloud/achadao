import { describe, expect, it } from "vitest";
import { assinar, montarAutorizacao } from "../../src/shopee/assinatura";

// Vetor calculado à parte (node:crypto e sha256sum, fora do código testado):
// SHA256("123456" + "1700000000" + corpo + "segredo-de-teste")
const CORPO = '{"query":"{ productOfferV2 { nodes { itemId } } }"}';
const ASSINATURA = "166f8eff324f6ebd60e29377cadc976dd0bd3ac6a3308c5a3029009ed28a094f";

describe("assinar", () => {
  it("bate com o vetor fixo calculado à parte", () => {
    expect(assinar("123456", 1700000000, CORPO, "segredo-de-teste")).toBe(ASSINATURA);
  });

  it("devolve hexadecimal minúsculo de 64 caracteres", () => {
    expect(assinar("1", 1, "{}", "s")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("muda quando qualquer parte muda", () => {
    const base = assinar("123456", 1700000000, CORPO, "segredo-de-teste");
    expect(assinar("123457", 1700000000, CORPO, "segredo-de-teste")).not.toBe(base);
    expect(assinar("123456", 1700000001, CORPO, "segredo-de-teste")).not.toBe(base);
    expect(assinar("123456", 1700000000, CORPO + " ", "segredo-de-teste")).not.toBe(base);
    expect(assinar("123456", 1700000000, CORPO, "outro-segredo")).not.toBe(base);
  });
});

describe("montarAutorizacao", () => {
  it("monta o header no formato documentado", () => {
    expect(montarAutorizacao("123456", 1700000000, CORPO, "segredo-de-teste")).toBe(
      `SHA256 Credential=123456, Timestamp=1700000000, Signature=${ASSINATURA}`,
    );
  });

  it("não contém o segredo", () => {
    expect(montarAutorizacao("123456", 1700000000, CORPO, "segredo-de-teste")).not.toContain("segredo-de-teste");
  });
});
