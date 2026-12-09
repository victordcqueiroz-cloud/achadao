import type { OfertaPublica } from "@achadao/dados";

/**
 * Quanto a pessoa economiza em relação ao preço típico dos últimos 60 dias.
 * Só existe com desconto real (`selo.descontoReal > 0`) e preço típico acima do preço de hoje:
 * maquiado, histórico em formação e oferta sem típico devolvem `null`, e a tela não mostra "Você economiza".
 */
export function economia(o: Pick<OfertaPublica, "preco" | "selo">): number | null {
  const { descontoReal, precoTipico } = o.selo;
  if ((descontoReal ?? 0) <= 0 || precoTipico === null || precoTipico === undefined || precoTipico <= o.preco) return null;
  return Math.round((precoTipico - o.preco) * 100) / 100;
}
