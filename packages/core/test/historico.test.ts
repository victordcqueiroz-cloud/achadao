import { describe, expect, it } from "vitest";
import { compactarHistorico } from "../src/historico";
import { agora, diasAtras } from "./auxiliares";

const MIN = 60 * 1000;
const mesmoDia = (base: Date, n: number, preco: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => ({ em: new Date(base.getTime() - i * MIN), preco: preco(i) }));

describe("compactarHistorico", () => {
  it("mantém todos os pontos do mesmo dia há 3 dias", () => {
    const pontos = mesmoDia(diasAtras(3), 12, (i) => 100 + i);
    expect(compactarHistorico(pontos, agora)).toHaveLength(12);
  });

  it("mantém só o menor preço por dia há 10 dias", () => {
    const pontos = mesmoDia(diasAtras(10), 12, (i) => 100 + ((i * 7) % 12));
    const r = compactarHistorico(pontos, agora);
    expect(r).toHaveLength(1);
    expect(r[0]?.preco).toBe(100);
  });

  it("em empate de preço mantém o mais antigo", () => {
    const base = diasAtras(10);
    const antigo = { em: new Date(base.getTime() - 5 * MIN), preco: 50 };
    const novo = { em: base, preco: 50 };
    expect(compactarHistorico([novo, antigo], agora)).toEqual([antigo]);
  });

  it("remove ponto há 91 dias", () => {
    expect(compactarHistorico([{ em: diasAtras(91), preco: 10 }], agora)).toEqual([]);
  });

  it("mantém ponto há exatamente 90 dias", () => {
    expect(compactarHistorico([{ em: diasAtras(90), preco: 10 }], agora)).toHaveLength(1);
  });

  it("mantém pontos futuros e ordena do mais antigo ao mais novo sem mutar a entrada", () => {
    const futuro = { em: new Date(agora.getTime() + 60 * MIN), preco: 5 };
    const velho = { em: diasAtras(20), preco: 9 };
    const recente = { em: diasAtras(1), preco: 7 };
    const entrada = [futuro, recente, velho];
    const copia = [...entrada];
    expect(compactarHistorico(entrada, agora)).toEqual([velho, recente, futuro]);
    expect(entrada).toEqual(copia);
  });
});
