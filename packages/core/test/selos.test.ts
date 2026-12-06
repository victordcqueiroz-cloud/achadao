import { describe, expect, test } from "vitest";
import { calcularSelo } from "../src/index";
import { agora, diasAtras, pontosDiarios, serie } from "./auxiliares";

describe("calcularSelo", () => {
  test("menos de 14 dias de histórico vira formação", () => {
    const r = calcularSelo(100, 200, pontosDiarios([120, 110], diasAtras(13)), agora);
    expect(r).toEqual({ selo: "formacao", descontoReal: null, precoTipico: null });
  });
  test("menor ou igual ao menor preço de 60 dias", () => {
    const r = calcularSelo(90, 110, pontosDiarios(serie(20, 100), diasAtras(30)), agora);
    expect(r.selo).toBe("menor_preco");
  });
  test("preço 'de' mais de 20% acima do maior praticado é maquiado", () => {
    const r = calcularSelo(95, 121, pontosDiarios(serie(30, 100), diasAtras(30)), agora);
    expect(r.selo).toBe("maquiado");
  });
  test("preço 'de' exatamente 20% acima não é maquiado", () => {
    const r = calcularSelo(95, 120, pontosDiarios(serie(30, 100), diasAtras(30)), agora);
    expect(r.selo).not.toBe("maquiado");
  });
  test("alta de mais de 15% nos 14 dias antes da queda é maquiado (metade do dobro)", () => {
    const h = [...pontosDiarios(serie(30, 100), diasAtras(44)), ...pontosDiarios(serie(14, 120), diasAtras(14))];
    expect(calcularSelo(100, null, h, agora).selo).toBe("maquiado");
  });
  test("alta de exatamente 15% antes da queda não é maquiado", () => {
    const h = [...pontosDiarios(serie(30, 100), diasAtras(44)), ...pontosDiarios(serie(14, 115), diasAtras(14))];
    expect(calcularSelo(100, null, h, agora).selo).not.toBe("maquiado");
  });
  test("série estável não dispara alta prévia", () => {
    const h = pontosDiarios(serie(44, 100), diasAtras(44));
    expect(calcularSelo(100, null, h, agora).selo).not.toBe("maquiado");
  });
  test("desconto real usa a mediana, não a média", () => {
    const h = pontosDiarios([...serie(19, 100), 1000], diasAtras(20));
    expect(calcularSelo(80, null, h, agora)).toMatchObject({ descontoReal: 20, precoTipico: 100 });
  });
  test("pontos mais velhos que 60 dias são ignorados", () => {
    const h = [...pontosDiarios(serie(10, 50), diasAtras(80)), ...pontosDiarios(serie(20, 100), diasAtras(20))];
    expect(calcularSelo(90, null, h, agora).selo).toBe("menor_preco");
  });
  test("preço acima do típico dá desconto real 0, nunca negativo", () => {
    expect(calcularSelo(130, null, pontosDiarios(serie(20, 100), diasAtras(20)), agora).descontoReal).toBe(0);
  });
});

const HORA = 60 * 60 * 1000;

/** Pontos de 2 em 2 horas, de `inicio` (inclusive) até `fim` (exclusive). */
function pontosDe2em2h(inicio: Date, fim: Date, preco: (t: number, i: number) => number) {
  const pontos = [];
  for (let t = inicio.getTime(), i = 0; t < fim.getTime(); t += 2 * HORA, i++) pontos.push({ em: new Date(t), preco: preco(t, i) });
  return pontos;
}

// gerador determinístico (mulberry32)
function gerador(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

describe("calcularSelo conta dias, não leituras", () => {
  test("37 dias a 200 e 8 dias a 150, com leituras densas nos últimos 7 dias: desconto real 25", () => {
    const h = [
      ...pontosDiarios(serie(37, 200), diasAtras(45)),
      ...pontosDiarios([150], diasAtras(8)),
      ...pontosDe2em2h(diasAtras(7), agora, () => 150),
    ];
    const r = calcularSelo(150, null, h, agora);
    expect(r.selo).not.toBe("formacao");
    expect(r).toMatchObject({ descontoReal: 25, precoTipico: 200 });
  });

  test("preço estável com ruído de ±15% ao longo do dia nunca vira maquiado", () => {
    for (let semente = 1; semente <= 200; semente++) {
      const aleatorio = gerador(semente);
      const ruido = () => 100 * (0.85 + 0.3 * aleatorio());
      const h = pontosDe2em2h(diasAtras(45), agora, ruido);
      const r = calcularSelo(ruido(), null, h, agora);
      expect(r.selo, `semente ${semente}`).not.toBe("maquiado");
    }
  });

  test("exatamente 13 dias distintos é formação; 14 já calcula o selo", () => {
    expect(calcularSelo(100, null, pontosDiarios(serie(13, 100), diasAtras(13)), agora).selo).toBe("formacao");
    expect(calcularSelo(100, null, pontosDiarios(serie(14, 100), diasAtras(14)), agora).selo).not.toBe("formacao");
  });

  test("dois pontos no mesmo dia de Manaus, mas em dias UTC diferentes, contam como um dia", () => {
    // 13 dias ao meio-dia de Manaus; um ponto extra às 22h de Manaus (02h UTC do dia seguinte) no dia mais recente
    const h = pontosDiarios(serie(13, 100), diasAtras(13));
    const ultimo = h.at(-1)!.em;
    const extra = new Date(ultimo.getTime() + 10 * HORA);
    expect(extra.toISOString().slice(0, 10)).not.toBe(ultimo.toISOString().slice(0, 10));
    expect(calcularSelo(100, null, [...h, { em: extra, preco: 100 }], agora).selo).toBe("formacao");
  });

  test("o menor preço de cada dia representa o dia (pico no mesmo dia não infla a mediana)", () => {
    const h = pontosDiarios(serie(20, 100), diasAtras(20)).flatMap((p) => [p, { em: new Date(p.em.getTime() + HORA), preco: 300 }, { em: new Date(p.em.getTime() + 2 * HORA), preco: 300 }]);
    expect(calcularSelo(90, null, h, agora)).toMatchObject({ precoTipico: 100, descontoReal: 10, selo: "menor_preco" });
  });
});

describe("motivo do desconto maquiado", () => {
  test("preço 'de' inflado tem motivo de_inflado", () => {
    expect(calcularSelo(95, 121, pontosDiarios(serie(30, 100), diasAtras(30)), agora)).toMatchObject({ selo: "maquiado", motivo: "de_inflado" });
  });
  test("alta antes da queda tem motivo alta_previa", () => {
    const h = [...pontosDiarios(serie(30, 100), diasAtras(44)), ...pontosDiarios(serie(14, 120), diasAtras(14))];
    expect(calcularSelo(100, null, h, agora)).toMatchObject({ selo: "maquiado", motivo: "alta_previa" });
  });
  test("selos que não são maquiado não têm motivo", () => {
    const r = calcularSelo(90, 110, pontosDiarios(serie(20, 100), diasAtras(30)), agora);
    expect(r.selo).toBe("menor_preco");
    expect(r).not.toHaveProperty("motivo");
  });
});
