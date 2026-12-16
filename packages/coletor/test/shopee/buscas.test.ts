import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { carregarBuscas, CAMINHO_BUSCAS_PADRAO, validarBuscas } from "../../src/shopee/buscas";

describe("validarBuscas", () => {
  it("aceita a lista no formato documentado", () => {
    expect(validarBuscas([{ categoria: "Games", palavra: "headset gamer", limite: 15 }])).toEqual([
      { categoria: "Games", palavra: "headset gamer", limite: 15 },
    ]);
  });

  it.each([
    ["não é lista", {}],
    ["lista vazia", []],
    ["item não é objeto", [1]],
    ["sem categoria", [{ palavra: "x", limite: 5 }]],
    ["palavra vazia", [{ categoria: "Games", palavra: " ", limite: 5 }]],
    ["limite zero", [{ categoria: "Games", palavra: "x", limite: 0 }]],
    ["limite acima de 50", [{ categoria: "Games", palavra: "x", limite: 51 }]],
    ["limite não inteiro", [{ categoria: "Games", palavra: "x", limite: 2.5 }]],
  ])("recusa: %s", (_n, entrada) => {
    expect(() => validarBuscas(entrada)).toThrow(/buscas/i);
  });
});

describe("carregarBuscas", () => {
  it("lê o arquivo JSON", () => {
    const dir = mkdtempSync(join(tmpdir(), "achadao-"));
    const arq = join(dir, "b.json");
    writeFileSync(arq, JSON.stringify([{ categoria: "Casa", palavra: "air fryer", limite: 15 }]));
    expect(carregarBuscas(arq)).toHaveLength(1);
  });

  it("explica quando o arquivo não existe ou não é JSON", () => {
    expect(() => carregarBuscas("/nao/existe.json")).toThrow(/buscas/i);
    const dir = mkdtempSync(join(tmpdir(), "achadao-"));
    const arq = join(dir, "b.json");
    writeFileSync(arq, "{ quebrado");
    expect(() => carregarBuscas(arq)).toThrow(/buscas/i);
  });

  it("o arquivo inicial do repositório é válido: 11 categorias, 2 a 6 buscas cada, 15 itens; Games com mais", () => {
    const buscas = carregarBuscas(CAMINHO_BUSCAS_PADRAO);
    const porCategoria = new Map<string, number>();
    for (const b of buscas) {
      expect(b.limite).toBe(15);
      porCategoria.set(b.categoria, (porCategoria.get(b.categoria) ?? 0) + 1);
    }
    expect([...porCategoria.keys()].sort()).toEqual(
      ["Beleza", "Casa", "Celular", "Cozinha", "Eletrônicos", "Escritório", "Esporte", "Games", "Informática", "Livros", "Moda"],
    );
    for (const [categoria, n] of porCategoria) {
      if (categoria === "Games") expect(n).toBeGreaterThanOrEqual(6);
      else expect(n).toBeGreaterThanOrEqual(2), expect(n).toBeLessThanOrEqual(6);
    }
  });
});
