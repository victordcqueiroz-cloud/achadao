import { describe, expect, it } from "vitest";
import { RepositorioMemoria } from "@achadao/dados";
import { executarColeta } from "../src/executar";
import { ColetorExemplo } from "../src/exemplo";
import type { Coletor } from "../src/coletor";

const t0 = new Date("2026-03-10T10:00:00Z");

describe("executarColeta", () => {
  it("um coletor falho não impede o outro nem marca suas ofertas", async () => {
    const repo = new RepositorioMemoria();
    await executarColeta([new ColetorExemplo(1, { agora: () => t0 })], repo, t0);
    const antes = await repo.listarPorLoja("exemplo");
    const falho: Coletor = {
      loja: "exemplo",
      ausenciaEsgota: true,
      coletar: async () => {
        throw new Error("falhou");
      },
    };
    const bom = new ColetorExemplo(1, { agora: () => t0 });
    const rels = await executarColeta([falho, bom], repo, t0);
    expect(rels).toHaveLength(2);
    expect(rels[0]!.erro).toBe("falhou");
    expect(rels[1]!.salvas).toBeGreaterThan(0);
    const depois = await repo.listarPorLoja("exemplo");
    expect(depois.length).toBe(antes.length);
  });

  it("falha do primeiro sozinho não marca ofertas existentes", async () => {
    const repo = new RepositorioMemoria();
    await executarColeta([new ColetorExemplo(1, { agora: () => t0 })], repo, t0);
    const disponiveisAntes = (await repo.listarPorLoja("exemplo")).filter((o) => o.disponivel).length;
    expect(disponiveisAntes).toBeGreaterThanOrEqual(38);
    const falho: Coletor = { loja: "exemplo", ausenciaEsgota: true, coletar: async () => { throw new Error("x"); } };
    await executarColeta([falho], repo, t0);
    const lista = await repo.listarPorLoja("exemplo");
    expect(lista.filter((o) => o.disponivel).length).toBe(disponiveisAntes);
  });
});
