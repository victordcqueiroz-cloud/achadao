import { describe, expect, it } from "vitest";
import { limparTitulo } from "../src/lib/titulo";

describe("limparTitulo", () => {
  it("tira etiquetas entre colchetes e emojis", () => {
    expect(limparTitulo("[sour] 2027 Calendário de mesa mini 🗓️✨")).toBe("2027 Calendário de mesa mini");
    expect(limparTitulo("【Oferta】Fone Bluetooth 🔥🔥")).toBe("Fone Bluetooth");
  });
  it("tira marcação e pontuação solta", () => {
    expect(limparTitulo("**Mochila Executiva** Impermeável ,")).toBe("Mochila Executiva Impermeável");
    expect(limparTitulo(", Garrafa Térmica 1L")).toBe("Garrafa Térmica 1L");
    expect(limparTitulo("Cabo HDMI 2.0 ,4K  ,  3 metros")).toBe("Cabo HDMI 2.0, 4K, 3 metros");
  });
  it("mantém parênteses e o resto do título", () => {
    expect(limparTitulo("(Des)construção: um livro")).toBe("(Des)construção: um livro");
  });
  it("título todo em maiúsculas vira frase, sem mexer em siglas curtas", () => {
    expect(limparTitulo("CADEIRA GAMER RECLINÁVEL COM RGB")).toBe("Cadeira gamer reclinável com RGB");
  });
  it("palavras gritadas num título misto viram Capitalizadas", () => {
    expect(limparTitulo("CADEIRA GAMER RECLINÁVEL Com Almofadas e LED")).toBe("Cadeira Gamer Reclinável Com Almofadas e LED");
  });
  it("nunca devolve vazio", () => {
    expect(limparTitulo("🔥🔥")).toBe("🔥🔥");
  });
});
