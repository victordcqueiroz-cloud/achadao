import { describe, expect, it } from "vitest";
import { linkWhatsApp } from "../src/lib/compartilhar";

describe("linkWhatsApp", () => {
  it("monta https://wa.me/?text= com título e endereço separados por espaço", () => {
    expect(linkWhatsApp("SSD", "https://achadao.test/oferta/ssd")).toBe(`https://wa.me/?text=${encodeURIComponent("SSD https://achadao.test/oferta/ssd")}`);
  });
  it("codifica acentos, & e espaços (nada escapa para a query)", () => {
    const link = linkWhatsApp("Café & Pão: 50% off?", "https://achadao.test/oferta/cafe");
    const texto = link.slice("https://wa.me/?text=".length);
    expect(texto).not.toMatch(/[ &?é]/);
    expect(texto).toContain("Caf%C3%A9%20%26%20P%C3%A3o");
    expect(new URL(link).searchParams.get("text")).toBe("Café & Pão: 50% off? https://achadao.test/oferta/cafe");
    expect([...new URL(link).searchParams.keys()]).toEqual(["text"]);
  });
});
