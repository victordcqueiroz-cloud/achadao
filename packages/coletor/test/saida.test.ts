import { describe, expect, it } from "vitest";
import { avaliarSaida } from "../src/saida";
import type { RelatorioColeta } from "../src/processar";

const rel = (p: Partial<RelatorioColeta> = {}): RelatorioColeta => ({
  loja: "shopee", salvas: 10, rejeitadas: [], indisponiveis: 0, erro: null, ...p,
});

describe("avaliarSaida", () => {
  it("coleta normal: código 0 e nenhuma linha", () => {
    expect(avaliarSaida([rel()])).toEqual({ codigo: 0, linhas: [] });
  });
  it("algumas rejeitadas, mas com salvas: continua verde", () => {
    expect(avaliarSaida([rel({ rejeitadas: [{ idNaLoja: "1", motivo: "x" }] })]).codigo).toBe(0);
  });
  it("nada gravado e com rejeições: falha e mostra o primeiro motivo", () => {
    const s = avaliarSaida([rel({ salvas: 0, rejeitadas: [{ idNaLoja: "1", motivo: "relation \"ofertas\" violates not-null constraint" }, { idNaLoja: "2", motivo: "outro" }] })]);
    expect(s.codigo).toBe(1);
    expect(s.linhas).toHaveLength(1);
    expect(s.linhas[0]).toContain("not-null");
    expect(s.linhas[0]).not.toContain("outro");
  });
  it("nada gravado e nada rejeitado (catálogo vazio): não falha por isso", () => {
    expect(avaliarSaida([rel({ salvas: 0 })]).codigo).toBe(0);
  });
  it("todos com erro: falha", () => {
    expect(avaliarSaida([rel({ erro: "x" })]).codigo).toBe(1);
  });
  it("motivo é truncado", () => {
    expect(avaliarSaida([rel({ salvas: 0, rejeitadas: [{ idNaLoja: "1", motivo: "a".repeat(1000) }] })]).linhas[0]!.length).toBeLessThan(400);
  });
});
