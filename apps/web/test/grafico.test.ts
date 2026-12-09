import { describe, expect, it, vi } from "vitest";
import { calcularGeometria, porDia, rotuloDia } from "../src/lib/grafico";

// Meio-dia de SP (15:00Z) em cada dia, para não cair na fronteira do fuso.
const d = (dia: string, preco: number) => ({ em: `${dia}T15:00:00.000Z`, preco });
const HIST = [d("2026-10-11", 120), d("2026-10-20", 100), d("2026-11-09", 84.03), d("2026-11-20", 110), d("2026-12-09", 95)];

describe("porDia", () => {
  it("junta várias conferências do mesmo dia e fica com a última", () => {
    const r = porDia([
      { em: "2026-11-09T13:00:00.000Z", preco: 10 }, // 10h SP
      { em: "2026-11-09T17:00:00.000Z", preco: 12 }, // 14h SP
      { em: "2026-11-10T02:00:00.000Z", preco: 9 }, // 23h SP do dia 9
    ]);
    expect(r).toEqual([{ dia: "2026-11-09", preco: 9 }]);
  });
  it("usa o dia de São Paulo", () => {
    expect(porDia([{ em: "2026-11-10T02:00:00.000Z", preco: 5 }])).toEqual([{ dia: "2026-11-09", preco: 5 }]);
  });
  it("devolve em ordem crescente mesmo com entrada desordenada", () => {
    const r = porDia([d("2026-11-12", 3), d("2026-11-10", 1)]);
    expect(r.map((x) => x.dia)).toEqual(["2026-11-10", "2026-11-12"]);
  });
});

describe("rotuloDia", () => {
  it("formata dia e mês curto, e 'hoje' para o último", () => {
    expect(rotuloDia("2026-11-09", false)).toBe("9 nov");
    expect(rotuloDia("2026-10-11", false)).toBe("11 out");
    expect(rotuloDia("2026-12-09", true)).toBe("hoje");
  });
});

describe("calcularGeometria", () => {
  it("ticksY tem menor, meio e maior com rótulo em reais inteiros", () => {
    const g = calcularGeometria(HIST, 110)!;
    expect(g.ticksY.map((t) => t.rotulo)).toEqual(["R$ 84", "R$ 102", "R$ 120"]);
    expect(g.ticksY[0]!.y).toBeGreaterThan(g.ticksY[1]!.y);
    expect(g.ticksY[1]!.y).toBeGreaterThan(g.ticksY[2]!.y);
  });
  it("ticksY considera o típico quando ele passa do maior preço", () => {
    const g = calcularGeometria(HIST, 150)!;
    expect(g.ticksY.at(-1)!.rotulo).toBe("R$ 150");
  });
  it('ticksX tem 4 rótulos e o último é "hoje"', () => {
    const g = calcularGeometria(HIST, 110)!;
    expect(g.ticksX).toHaveLength(4);
    expect(g.ticksX[0]!.rotulo).toBe("11 out");
    expect(g.ticksX.at(-1)!.rotulo).toBe("hoje");
    expect(g.ticksX.map((t) => t.ancora)).toEqual(["start", "middle", "middle", "end"]);
    expect(g.ticksX[0]!.x).toBeLessThan(g.ticksX[1]!.x);
  });
  it("menor aponta o dia do preço mínimo", () => {
    const g = calcularGeometria(HIST, 110)!;
    expect(g.menor).toMatchObject({ preco: 84.03, dia: "2026-11-09" });
  });
  it("menor é null quando o mínimo é hoje", () => {
    const g = calcularGeometria([d("2026-12-01", 100), d("2026-12-09", 80)], null)!;
    expect(g.menor).toBeNull();
  });
  it("dias traz um ponto por dia, e a margem esquerda abre espaço para o eixo", () => {
    const g = calcularGeometria([...HIST, { em: "2026-12-09T20:00:00.000Z", preco: 90 }], 110)!;
    expect(g.dias).toHaveLength(5);
    expect(g.dias.at(-1)!.preco).toBe(90);
    expect(g.area.esquerda).toBeGreaterThanOrEqual(56);
    expect(g.dias[0]!.x).toBeCloseTo(g.area.esquerda);
  });
  it("com um dia só devolve null", () => {
    expect(calcularGeometria([d("2026-12-09", 10), { em: "2026-12-09T20:00:00.000Z", preco: 9 }], 10)).toBeNull();
    expect(calcularGeometria([], null)).toBeNull();
  });
  it("ticksX com 2 dias tem 2 rótulos (sem repetir hoje)", () => {
    const g = calcularGeometria([d("2026-12-01", 100), d("2026-12-09", 80)], null)!;
    expect(g.ticksX.map((t) => t.rotulo)).toEqual(["1 dez", "hoje"]);
    expect(g.ticksX.map((t) => t.ancora)).toEqual(["start", "end"]);
  });
  it("ticksX com 3 dias tem até 3 rótulos, sem repetição", () => {
    const g = calcularGeometria([d("2026-12-01", 100), d("2026-12-05", 90), d("2026-12-09", 80)], null)!;
    const r = g.ticksX.map((t) => t.rotulo);
    expect(new Set(r).size).toBe(r.length);
    expect(r.length).toBeLessThanOrEqual(3);
    expect(r[0]).toBe("1 dez");
    expect(r.at(-1)).toBe("hoje");
  });
  it("ticksX posiciona por tempo: com lacuna, os rótulos ficam espalhados em x", () => {
    const hist = [d("2026-10-01", 1), d("2026-10-20", 2), d("2026-11-10", 3), d("2026-11-28", 4), d("2026-12-09", 5)];
    const g = calcularGeometria(hist, null)!;
    const xs = g.ticksX.map((t) => t.x);
    expect(g.ticksX.length).toBeGreaterThanOrEqual(3);
    expect(new Set(g.ticksX.map((t) => t.rotulo)).size).toBe(g.ticksX.length);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThan(40);
  });
});

describe("ligarGraficos", () => {
  it("chamado duas vezes na mesma raiz liga os eventos uma vez só", async () => {
    const chamadas: string[] = [];
    const alvo = () => ({ addEventListener: (t: string) => chamadas.push(t), contains: () => false, getBoundingClientRect: () => ({ left: 0, width: 600 }) });
    const svg = alvo();
    const balao = { children: [{}, {}, {}, {}], setAttribute: () => {} };
    const fig = {
      dataset: { dias: JSON.stringify([{ x: 1, y: 1, t: "a" }]) } as Record<string, string>,
      querySelector: (q: string) => (q === "svg" ? svg : q === "[data-balao]" ? balao : { removeAttribute: () => {} }),
    };
    const raiz = { querySelectorAll: () => (fig.dataset["ligado"] === undefined ? [fig] : []) };
    vi.stubGlobal("document", { addEventListener: (t: string) => chamadas.push(t), querySelectorAll: () => [] });
    const { ligarGraficos } = await import("../src/scripts/grafico");
    ligarGraficos(raiz as never);
    const primeira = chamadas.length;
    expect(primeira).toBeGreaterThan(0);
    ligarGraficos(raiz as never);
    expect(chamadas.length).toBe(primeira);
    vi.unstubAllGlobals();
  });
});
