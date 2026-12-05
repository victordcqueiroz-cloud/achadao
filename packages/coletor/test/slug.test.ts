import { describe, expect, it } from "vitest";
import { criarSlug } from "../src/slug";

describe("criarSlug", () => {
  it("normaliza acentos e termina com loja e hash", () => {
    const s = criarSlug("Fone Bluetooth Ção!", "shopee", "123");
    expect(s.startsWith("fone-bluetooth-cao-shopee-")).toBe(true);
    expect(s).toMatch(/^[a-z0-9-]+-[0-9a-f]{6}$/);
  });
  it("limita a 80 caracteres mantendo o sufixo", () => {
    const s = criarSlug("a".repeat(300), "exemplo", "x");
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s).toMatch(/-exemplo-[0-9a-f]{6}$/);
  });
  it("é determinístico", () => {
    expect(criarSlug("Teste", "exemplo", "9")).toBe(criarSlug("Teste", "exemplo", "9"));
  });
});
