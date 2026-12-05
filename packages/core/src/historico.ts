import { diaCivilManaus } from "./dia";
import type { PontoPreco } from "./tipos";

const DIA_MS = 24 * 60 * 60 * 1000;
const DIAS_COMPLETOS = 7; // hoje + 6 dias anteriores: todos os pontos
const DIAS_MAXIMOS = 90;

function diasCivisEntre(dia: string, referencia: string): number {
  return Math.round((Date.parse(referencia) - Date.parse(dia)) / DIA_MS);
}

/**
 * Compacta o histórico: últimos 7 dias civis (America/Manaus) completos;
 * de 7 a 90 dias, só o menor preço por dia (empate: o mais antigo);
 * mais de 90 dias, removido. Retorna do mais antigo ao mais novo.
 */
export function compactarHistorico(pontos: PontoPreco[], agora: Date): PontoPreco[] {
  const hoje = diaCivilManaus(agora);
  const mantidos: PontoPreco[] = [];
  const melhorPorDia = new Map<string, PontoPreco>();

  for (const ponto of pontos) {
    const dia = diaCivilManaus(ponto.em);
    const diff = diasCivisEntre(dia, hoje);
    if (diff > DIAS_MAXIMOS) continue;
    if (diff < DIAS_COMPLETOS) {
      mantidos.push(ponto);
      continue;
    }
    const atual = melhorPorDia.get(dia);
    if (
      !atual ||
      ponto.preco < atual.preco ||
      (ponto.preco === atual.preco && ponto.em < atual.em)
    ) {
      melhorPorDia.set(dia, ponto);
    }
  }

  return [...mantidos, ...melhorPorDia.values()].sort((a, b) => a.em.getTime() - b.em.getTime());
}
