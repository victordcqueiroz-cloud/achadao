import { describe, expect, it } from "vitest";
import { MAX_INCLINACAO_X, MAX_INCLINACAO_Y, inclinacao, EXEMPLOS_BUSCA, JANELA_CONTAGEM_INICIAL_MS, MS_APAGAR, MS_ESCREVER, MS_PAUSA, type EstadoDigitacao, deveContar, easeOutCubic, proximoPlaceholder, valorNaContagem } from "../src/lib/animacao";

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
  it("parte de uma fração do preço, sem passar por zero", () => {
    expect(valorNaContagem(200, 0, 0.75)).toBe(150);
    expect(valorNaContagem(200, 1, 0.75)).toBe(200);
  });
});

describe("proximoPlaceholder", () => {
  it("escreve uma letra por vez", () => {
    const r = proximoPlaceholder({ indice: 0, letras: 0, apagando: false }, ["fone"]);
    expect(r.texto).toBe("Buscar f");
    expect(r.esperaMs).toBe(MS_ESCREVER);
  });
  it("espera a pausa com a palavra completa e passa a apagar", () => {
    const r = proximoPlaceholder({ indice: 0, letras: 3, apagando: false }, ["fone"]);
    expect(r.estado).toEqual({ indice: 0, letras: 4, apagando: true });
    expect(r.esperaMs).toBe(MS_PAUSA);
    expect(r.texto).toBe("Buscar fone");
  });
  it("apaga rápido e passa ao próximo exemplo (circular)", () => {
    const r = proximoPlaceholder({ indice: 0, letras: 1, apagando: true }, ["fone", "air fryer"]);
    expect(r.estado).toEqual({ indice: 1, letras: 0, apagando: false });
    expect(r.texto).toBe("Buscar ");
    expect(r.esperaMs).toBe(MS_APAGAR);
  });
});

describe("deveContar", () => {
  it("conta o preço já visível só dentro da janela inicial", () => {
    expect(deveContar(true, 100)).toBe(true);
    expect(deveContar(true, JANELA_CONTAGEM_INICIAL_MS)).toBe(true);
  });
  it("não zera de novo um preço já visível depois da janela (conexão lenta)", () => {
    expect(deveContar(true, JANELA_CONTAGEM_INICIAL_MS + 1)).toBe(false);
    expect(deveContar(true, 5000)).toBe(false);
  });
  it("preço que entra em vista depois, por rolagem, sempre conta", () => {
    expect(deveContar(false, 100)).toBe(true);
    expect(deveContar(false, 60_000)).toBe(true);
  });
});

describe("uma volta do placeholder", () => {
  /** Soma as esperas até o índice voltar a 0 (o que animacoes.ts trata como fim da volta). */
  function voltaCompleta(exemplos: readonly string[]): { totalMs: number; passos: number } {
    let estado: EstadoDigitacao = { indice: 0, letras: 0, apagando: false };
    let totalMs = 0;
    let passos = 0;
    for (;;) {
      const r = proximoPlaceholder(estado, exemplos);
      const deuVolta = estado.apagando && !r.estado.apagando && r.estado.indice === 0;
      estado = r.estado;
      passos++;
      if (deuVolta) return { totalMs, passos };
      totalMs += r.esperaMs;
      if (passos > 10_000) throw new Error("não terminou");
    }
  }
  it("os exemplos configurados terminam em menos de 5 s (movimento automático)", () => {
    expect(EXEMPLOS_BUSCA.length).toBeGreaterThan(0);
    const { totalMs } = voltaCompleta(EXEMPLOS_BUSCA);
    expect(totalMs).toBeLessThan(5000);
  });
  it("volta ao índice 0 depois do último exemplo", () => {
    const ex = ["ab", "cd", "ef"];
    const r = proximoPlaceholder({ indice: 2, letras: 1, apagando: true }, ex);
    expect(r.estado).toEqual({ indice: 0, letras: 0, apagando: false });
    expect(r.texto).toBe("Buscar ");
  });
});

describe("inclinacao", () => {
  const r = { left: 100, top: 200, width: 200, height: 100 };
  it("no centro não inclina", () => {
    const i = inclinacao(200, 250, r);
    expect(Math.abs(i.rx)).toBe(0);
    expect(Math.abs(i.ry)).toBe(0);
  });
  it("ponteiro no canto superior direito levanta esse canto: rotateX negativo (topo vem) e rotateY negativo (direita vem)", () => {
    const i = inclinacao(300, 200, r);
    expect(i.rx).toBeLessThan(0);
    expect(i.ry).toBeLessThan(0);
  });
  it("nos cantos chega ao máximo e o sinal acompanha o lado (canto sob o ponteiro sobe)", () => {
    expect(inclinacao(300, 300, r)).toEqual({ rx: MAX_INCLINACAO_X, ry: -MAX_INCLINACAO_Y });
    expect(inclinacao(100, 200, r)).toEqual({ rx: -MAX_INCLINACAO_X, ry: MAX_INCLINACAO_Y });
  });
  it("x e y ficam presos em \u00b10,5 mesmo com o ponteiro fora do retângulo (rect velho)", () => {
    expect(inclinacao(9999, 9999, r)).toEqual({ rx: MAX_INCLINACAO_X, ry: -MAX_INCLINACAO_Y });
    expect(inclinacao(-9999, -9999, r)).toEqual({ rx: -MAX_INCLINACAO_X, ry: MAX_INCLINACAO_Y });
  });
});
