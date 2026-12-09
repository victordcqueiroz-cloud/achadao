import { describe, expect, it } from "vitest";
import { ICONES } from "../src/lib/icones";

const NOMES = ["inicio", "categorias", "salvos", "cupons", "mais", "buscar", "enviar", "filtros", "ordem", "fechar", "esquerda", "direita", "compartilhar", "escudo", "relogio", "check", "lixeira"];

describe("ícones", () => {
  it("tem todos os nomes combinados, e cada um é só formas SVG (sem script, style ou atributo de evento)", () => {
    expect(Object.keys(ICONES).sort()).toEqual([...NOMES].sort());
    for (const miolo of Object.values(ICONES)) {
      expect(miolo).toMatch(/^(<(path|circle|rect)\b[^>]*\/>)+$/);
      expect(miolo).not.toMatch(/script|style=|\bon\w+=/i);
    }
  });
});
