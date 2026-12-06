import type { Snapshot } from "@achadao/dados";

export const AVISO_DEMONSTRACAO = "Site em demonstração: produtos e preços de exemplo, não são ofertas reais.";

/** O site está em demonstração quando o snapshot tem qualquer oferta da loja de exemplo. */
export function emDemonstracao(snapshot: Pick<Snapshot, "ofertas">): boolean {
  return snapshot.ofertas.some((o) => o.loja === "exemplo");
}
