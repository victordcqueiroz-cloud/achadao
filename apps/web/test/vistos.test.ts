import { describe, expect, it } from "vitest";
import { registrarVisto } from "../src/lib/vistos";

describe("registrarVisto", () => {
  it("põe o mais recente primeiro", () => {
    expect(registrarVisto(["a", "b"], "c")).toEqual(["c", "a", "b"]);
  });
  it("não repete: ver de novo leva o item para a frente", () => {
    expect(registrarVisto(["a", "b", "c"], "c")).toEqual(["c", "a", "b"]);
  });
  it("guarda no máximo 12 (ou o max dado)", () => {
    const doze = Array.from({ length: 12 }, (_, i) => `s${i}`);
    const r = registrarVisto(doze, "novo");
    expect(r).toHaveLength(12);
    expect(r[0]).toBe("novo");
    expect(r).not.toContain("s11");
    expect(registrarVisto(["a", "b"], "c", 2)).toEqual(["c", "a"]);
  });
  it("lista vazia", () => {
    expect(registrarVisto([], "a")).toEqual(["a"]);
  });
  it("não muda a lista original", () => {
    const lista = ["a"] as const;
    registrarVisto(lista, "b");
    expect(lista).toEqual(["a"]);
  });
});
