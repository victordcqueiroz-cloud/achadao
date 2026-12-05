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
