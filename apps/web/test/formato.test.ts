import { describe, expect, it } from "vitest";
import { descreverHistorico, formatarConferencia, formatarHoraSaoPaulo, formatarPreco } from "../src/lib/formato";

const NB = " ";

describe("formatarPreco", () => {
  it("usa vírgula, ponto de milhar e espaço não separável", () => {
    expect(formatarPreco(1299.9)).toBe(`R$${NB}1.299,90`);
    expect(formatarPreco(119.9)).toBe(`R$${NB}119,90`);
    expect(formatarPreco(1234567)).toBe(`R$${NB}1.234.567,00`);
  });
});

describe("descreverHistorico", () => {
  const p = (preco: number) => ({ em: "2026-12-01T12:00:00.000Z", preco });
  it("descreve queda", () => {
    expect(descreverHistorico([p(189), p(150), p(119.9)])).toBe(
      `Caiu de R$${NB}189,00 para R$${NB}119,90 nos últimos 60 dias`,
    );
  });
  it("descreve alta", () => {
    expect(descreverHistorico([p(100), p(120)])).toBe(
      `Subiu de R$${NB}100,00 para R$${NB}120,00 nos últimos 60 dias`,
    );
  });
  it("descreve preço estável", () => {
    expect(descreverHistorico([p(100), p(100)])).toBe(`Estável em R$${NB}100,00 nos últimos 60 dias`);
  });
  it("lida com histórico vazio ou de um ponto", () => {
    expect(descreverHistorico([])).toBe("Ainda sem histórico de preços");
    expect(descreverHistorico([p(50)])).toContain("em formação");
  });
});

describe("formatarConferencia", () => {
  it("usa o fuso America/Manaus", () => {
    expect(formatarConferencia("2026-12-05T18:00:00.000Z")).toBe("5 de dez., 14:00");
    expect(formatarConferencia("2026-01-01T02:05:00.000Z")).toBe("31 de dez., 22:05");
  });
});

describe("formatarHoraSaoPaulo", () => {
  it("converte o instante UTC para o horário de São Paulo (UTC-3)", () => {
    expect(formatarHoraSaoPaulo("2026-12-09T03:36:35.846Z")).toBe("00:36");
    expect(formatarHoraSaoPaulo("2026-12-09T15:05:00.000Z")).toBe("12:05");
  });
  it("data inválida: null (nunca inventa hora)", () => {
    expect(formatarHoraSaoPaulo("ontem")).toBeNull();
  });
});
