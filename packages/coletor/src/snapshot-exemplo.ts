import { fileURLToPath } from "node:url";
import {
  caminhoSnapshotPadrao,
  exportarSnapshot,
  gravarSnapshot,
  RepositorioMemoria,
} from "@achadao/dados";
import { executarColeta } from "./executar";
import { ColetorExemplo } from "./exemplo";

const DUAS_HORAS_MS = 2 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;

export type OpcoesSnapshotExemplo = { dias?: number; agora?: Date; caminho?: string };

/** Gera um snapshot de desenvolvimento sem banco: simula coletas de 2 em 2 horas. */
export async function gerarSnapshotExemplo(opcoes: OpcoesSnapshotExemplo = {}): Promise<string> {
  const agora = opcoes.agora ?? new Date();
  const dias = opcoes.dias ?? 45;
  const repo = new RepositorioMemoria();
  const inicio = agora.getTime() - dias * DIA_MS;
  for (let t = inicio; t < agora.getTime(); t += DUAS_HORAS_MS) {
    const instante = new Date(t);
    await executarColeta([new ColetorExemplo(1, { agora: () => instante, fim: agora })], repo, instante);
  }
  await executarColeta([new ColetorExemplo(1, { agora: () => agora, fim: agora })], repo, agora);
  return gravarSnapshot(await exportarSnapshot(repo, agora), opcoes.caminho ?? caminhoSnapshotPadrao());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const caminho = await gerarSnapshotExemplo();
  console.log(`Snapshot de exemplo gravado em ${caminho}`);
}
