import { describe, expect, it } from "vitest";
import { easeOutCubic, proximoPlaceholder, valorNaContagem } from "../src/lib/animacao";

describe("easeOutCubic", () => {
  it("clampa e calcula a curva", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBe(0.875);
  });
});

describe("valorNaContagem", () => {
  it("conta até o valor final exato", () => {
    expect(valorNaContagem(189.9, 1)).toBe(189.9);
    expect(valorNaContagem(189.9, 0)).toBe(0);
    expect(valorNaContagem(189.9, 0.5)).toBe(166);
    expect(valorNaContagem(189.9, 1.3)).toBe(189.9);
  });
});

describe("proximoPlaceholder", () => {
  it("escreve uma letra a 90 ms", () => {
    const r = proximoPlaceholder({ indice: 0, letras: 0, apagando: false }, ["fone"]);
    expect(r.texto).toBe("Buscar f");
    expect(r.esperaMs).toBe(90);
  });
  it("espera 1400 ms com a palavra completa e passa a apagar", () => {
    const r = proximoPlaceholder({ indice: 0, letras: 3, apagando: false }, ["fone"]);
    expect(r.estado).toEqual({ indice: 0, letras: 4, apagando: true });
    expect(r.esperaMs).toBe(1400);
    expect(r.texto).toBe("Buscar fone");
  });
  it("apaga a 40 ms e passa ao próximo exemplo (circular)", () => {
    const r = proximoPlaceholder({ indice: 0, letras: 1, apagando: true }, ["fone", "air fryer"]);
    expect(r.estado).toEqual({ indice: 1, letras: 0, apagando: false });
    expect(r.texto).toBe("Buscar ");
    expect(r.esperaMs).toBe(40);
  });
});
