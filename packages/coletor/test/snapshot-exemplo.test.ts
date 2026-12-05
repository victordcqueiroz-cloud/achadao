import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gerarSnapshotExemplo } from "../src/snapshot-exemplo";

describe("gerarSnapshotExemplo", () => {
  it("grava um snapshot com as 40 ofertas de exemplo", async () => {
    const dir = mkdtempSync(join(tmpdir(), "achadao-"));
    const caminho = join(dir, "sub", "snapshot.json");
    await gerarSnapshotExemplo({ dias: 3, agora: new Date("2026-12-05T12:00:00Z"), caminho });
    const s = JSON.parse(readFileSync(caminho, "utf8"));
    expect(s.ofertas).toHaveLength(40);
    expect(s.categorias).toHaveLength(8);
    expect(s.geradoEm).toBe("2026-12-05T12:00:00.000Z");
  });
});
