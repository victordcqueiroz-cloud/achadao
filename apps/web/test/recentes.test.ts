import { describe, expect, it } from "vitest";
import { adicionarRecente } from "../src/lib/recentes";

describe("adicionarRecente", () => {
  it("põe o novo primeiro e corta os espaços", () => {
    expect(adicionarRecente(["mouse"], "  fone  ")).toEqual(["fone", "mouse"]);
  });
  it("ignora termo vazio", () => {
    expect(adicionarRecente(["mouse"], "   ")).toEqual(["mouse"]);
  });
  it("tira duplicata sem olhar maiúsculas e mantém a grafia nova", () => {
    expect(adicionarRecente(["fone", "mouse"], "MOUSE")).toEqual(["MOUSE", "fone"]);
  });
  it("guarda no máximo 5 (ou o max dado)", () => {
    expect(adicionarRecente(["a", "b", "c", "d", "e"], "f")).toEqual(["f", "a", "b", "c", "d"]);
    expect(adicionarRecente(["a", "b"], "c", 2)).toEqual(["c", "a"]);
  });
  it("não muda a lista original", () => {
    const lista = ["a"] as const;
    adicionarRecente(lista, "b");
    expect(lista).toEqual(["a"]);
  });
});
