import { readFileSync } from "node:fs";
import type { Snapshot } from "@achadao/dados";
import bruto from "./snapshot.json";

// SNAPSHOT_PATH aponta o build para outro snapshot (usado nos testes, por exemplo com catálogo vazio).
const outro = process.env["SNAPSHOT_PATH"];
export const snapshot: Snapshot = outro ? (JSON.parse(readFileSync(outro, "utf8")) as Snapshot) : (bruto as unknown as Snapshot);
