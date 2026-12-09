import type { OfertaPublica } from "@achadao/dados";

export type FiltrosOfertas = {
  freteGratis: boolean;
  oficial: boolean;
  esconderEsgotados: boolean;
  /** Só ofertas com o selo "menor preço em 60 dias". */
  menor60: boolean;
  /** Lojas escolhidas; vazio quer dizer todas. */
  lojas: ReadonlySet<string>;
  ordem: "real" | "menor" | "recente";
};

/** Só os campos que o filtro lê. Assim a mesma função serve para os dados e para os cards da página. */
export type Filtravel = Pick<OfertaPublica, "preco" | "frete" | "disponivel" | "vendedorOficial" | "ultimaConferencia" | "loja"> & {
  selo: Pick<OfertaPublica["selo"], "descontoReal" | "selo">;
};

const total = (o: Filtravel) => o.preco + (o.frete ?? 0); // frete desconhecido não entra na soma
const real = (o: Filtravel) => o.selo.descontoReal ?? -1;
const quando = (o: Filtravel) => new Date(o.ultimaConferencia).getTime();

const COMPARAR: Record<FiltrosOfertas["ordem"], (a: Filtravel, b: Filtravel) => number> = {
  real: (a, b) => real(b) - real(a),
  menor: (a, b) => total(a) - total(b),
  recente: (a, b) => quando(b) - quando(a),
};

/** Filtra e ordena sem alterar a lista original. Indisponíveis ficam sempre no fim; empates mantêm a ordem de entrada. */
export function filtrarOrdenar<T extends Filtravel>(ofertas: readonly T[], f: FiltrosOfertas): T[] {
  const comparar = COMPARAR[f.ordem];
  return ofertas
    .filter((o) => (!f.freteGratis || o.frete === 0) && (!f.oficial || o.vendedorOficial) && (!f.esconderEsgotados || o.disponivel) && (!f.menor60 || o.selo.selo === "menor_preco") && (f.lojas.size === 0 || f.lojas.has(o.loja)))
    .map((o, i) => ({ o, i }))
    .sort((a, b) => Number(!a.o.disponivel) - Number(!b.o.disponivel) || comparar(a.o, b.o) || a.i - b.i)
    .map(({ o }) => o);
}
