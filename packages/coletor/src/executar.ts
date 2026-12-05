import type { RepositorioOfertas } from "@achadao/dados";
import type { Coletor } from "./coletor";
import { processarColeta, type RelatorioColeta } from "./processar";

export async function executarColeta(
  coletores: Coletor[],
  repo: RepositorioOfertas,
  agora: Date,
): Promise<RelatorioColeta[]> {
  const relatorios: RelatorioColeta[] = [];
  for (const c of coletores) relatorios.push(await processarColeta(c, repo, agora));
  return relatorios;
}

export type { Coletor } from "./coletor";
export type { RelatorioColeta } from "./processar";
