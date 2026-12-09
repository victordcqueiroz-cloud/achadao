import { describe, expect, it } from "vitest";
import { escoar, nivelAgua, SEGURAR_DURACAO_MS, SEGURAR_ESPERA_MS, SEGURAR_TOLERANCIA_PX } from "../src/lib/segurar";

describe("constantes do segurar", () => {
  it("espera 140 ms, enche em 750 ms e tolera 10 px", () => {
    expect(SEGURAR_ESPERA_MS).toBe(140);
    expect(SEGURAR_DURACAO_MS).toBe(750);
    expect(SEGURAR_TOLERANCIA_PX).toBe(10);
  });
});

describe("nivelAgua", () => {
  it("é linear e preso em [0, 1]", () => {
    expect(nivelAgua(0)).toBe(0);
    expect(nivelAgua(375)).toBe(0.5);
    expect(nivelAgua(750)).toBe(1);
    expect(nivelAgua(900)).toBe(1);
    expect(nivelAgua(-50)).toBe(0);
  });
  it("aceita outra duração", () => {
    expect(nivelAgua(500, 1000)).toBe(0.5);
  });
});

describe("escoar", () => {
  it("desce linearmente até 0 em 220 ms", () => {
    expect(escoar(0.6, 110)).toBeCloseTo(0.3, 10);
    expect(escoar(0.6, 220)).toBe(0);
    expect(escoar(0.6, 5000)).toBe(0);
    expect(escoar(0.6, 0)).toBe(0.6);
  });
  it("com o nível 1 também leva 220 ms", () => {
    expect(escoar(1, 110)).toBeCloseTo(0.5, 10);
  });
});
