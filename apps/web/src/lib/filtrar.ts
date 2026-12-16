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
  // Sem desconto real para comparar (ofertas novas), as conferidas mais recentemente vêm primeiro.
  real: (a, b) => real(b) - real(a) || quando(b) - quando(a),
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

/**
 * Mistura as categorias (uma de cada, em rodízio), mantendo a ordem dentro de cada uma.
 * Usada antes de ordenar: nos empates (ofertas ainda sem desconto real), a lista começa variada em vez de alfabética.
 */
export function intercalarCategorias<T extends { categoriaSlug: string }>(ofertas: readonly T[]): T[] {
  const grupos = new Map<string, T[]>();
  for (const o of ofertas) {
    const grupo = grupos.get(o.categoriaSlug);
    if (grupo) grupo.push(o);
    else grupos.set(o.categoriaSlug, [o]);
  }
  const filas = [...grupos.values()];
  const resultado: T[] = [];
  for (let i = 0; resultado.length < ofertas.length; i++) {
    for (const fila of filas) {
      const o = fila[i];
      if (o) resultado.push(o);
    }
  }
  return resultado;
}

/** Sem filtro e na ordem "desconto real": é como a lista chega do servidor. */
export const SEM_FILTRO: FiltrosOfertas = { freteGratis: false, oficial: false, esconderEsgotados: false, menor60: false, lojas: new Set(), ordem: "real" };

/** A ordem da lista sem filtro: categorias intercaladas e, por cima, o desconto real (a ordenação é estável). */
export function ordemPadrao<T extends Filtravel & { categoriaSlug: string }>(ofertas: readonly T[]): T[] {
  return filtrarOrdenar(intercalarCategorias(ofertas), SEM_FILTRO);
}
