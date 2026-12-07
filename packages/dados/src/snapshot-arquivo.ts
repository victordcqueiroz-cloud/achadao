import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Snapshot } from "./snapshot";

/** apps/web/src/dados/snapshot.json, resolvido a partir da raiz do repositório (não do cwd). */
export function caminhoSnapshotPadrao(): string {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
  return resolve(raiz, "apps/web/src/dados/snapshot.json");
}

export function gravarSnapshot(snapshot: Snapshot, caminho: string = caminhoSnapshotPadrao()): string {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, JSON.stringify(snapshot, null, 2) + "\n", "utf8");
  return caminho;
}
