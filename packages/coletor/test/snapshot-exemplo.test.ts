import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Snapshot } from "@achadao/dados";
import { gerarSnapshotExemplo } from "../src/snapshot-exemplo";

const AGORA = new Date("2026-12-05T12:00:00Z");
const gerar = async (dias: number): Promise<Snapshot> => {
  const caminho = join(mkdtempSync(join(tmpdir(), "achadao-")), "sub", "snapshot.json");
  await gerarSnapshotExemplo({ dias, agora: AGORA, caminho });
  return JSON.parse(readFileSync(caminho, "utf8")) as Snapshot;
};

describe("gerarSnapshotExemplo", () => {
  it("grava um snapshot com as 40 ofertas de exemplo", async () => {
    const s = await gerar(3);
    expect(s.ofertas).toHaveLength(40);
    expect(s.categorias).toHaveLength(8);
    expect(s.geradoEm).toBe("2026-12-05T12:00:00.000Z");
  });

  it("45 dias de coletas geram selos realistas: menores preços, os dois tipos de maquiado e quedas", async () => {
    const s = await gerar(45);
    const selos = s.ofertas.map((o) => o.selo);
    expect(selos.filter((x) => x.selo === "menor_preco").length).toBeGreaterThanOrEqual(3);
    expect(selos.filter((x) => x.selo === "maquiado" && x.motivo === "de_inflado").length).toBeGreaterThanOrEqual(1);
    expect(selos.filter((x) => x.selo === "maquiado" && x.motivo === "alta_previa").length).toBeGreaterThanOrEqual(1);
    expect(selos.filter((x) => x.selo === "formacao").length).toBeGreaterThanOrEqual(1);
    expect(s.quedas.length).toBeGreaterThanOrEqual(3);
    // quedas só de ofertas honestas
    const porSlug = new Map(s.ofertas.map((o) => [o.slug, o]));
    for (const q of s.quedas) expect(["menor_preco", "normal"]).toContain(porSlug.get(q.slug)!.selo.selo);
    // a maioria é estável: sem selo especial
    expect(selos.filter((x) => x.selo === "normal").length).toBeGreaterThan(s.ofertas.length / 2);
  }, 60_000);
});
