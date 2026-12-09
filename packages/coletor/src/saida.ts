import type { RelatorioColeta } from "./processar";

const MOTIVO_MAX = 200;

/**
 * Decide o código de saída da coleta e as linhas de log:
 * - falha se todos os coletores deram erro;
 * - falha se algum coletor não gravou nada (salvas = 0) e rejeitou ofertas: migração faltando, host fora da lista etc.
 * Mostra só o primeiro motivo de rejeição (motivos vêm da validação e do banco; nunca de segredos).
 */
export function avaliarSaida(relatorios: RelatorioColeta[]): { codigo: number; linhas: string[] } {
  const linhas: string[] = [];
  let codigo = 0;
  if (relatorios.length > 0 && relatorios.every((r) => r.erro !== null)) codigo = 1;
  for (const r of relatorios) {
    const primeira = r.rejeitadas[0];
    if (r.salvas === 0 && primeira) {
      linhas.push(`${r.loja}: nenhuma oferta gravada, ${r.rejeitadas.length} rejeitadas; primeiro motivo: ${primeira.motivo.slice(0, MOTIVO_MAX)}`);
      codigo = 1;
    }
  }
  return { codigo, linhas };
}
