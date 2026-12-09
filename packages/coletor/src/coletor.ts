import type { Loja, OfertaColetada } from "@achadao/core";

/** Resultado de conferir ofertas já conhecidas, uma a uma. */
export type Reconferencia = {
  /** Ainda existem: dados novos, tratados como se tivessem vindo na coleta. */
  encontradas: OfertaColetada[];
  /** Ausência confirmada pela loja: só estas podem ser marcadas como indisponíveis. */
  ausentes: string[];
};

export interface Coletor {
  loja: Loja;
  /**
   * true: quem não veio na coleta sumiu (catálogo completo). false: a coleta é por busca e o catálogo muda
   * de uma rodada para outra, então ausência não prova nada e a oferta não é marcada indisponível por isso.
   */
  readonly ausenciaEsgota: boolean;
  coletar(): Promise<OfertaColetada[]>;
  /** Só para ausenciaEsgota=false: confere por id as ofertas que não vieram. Falha ou dúvida = nem encontrada nem ausente. */
  reconferir?(idsNaLoja: string[]): Promise<Reconferencia>;
}
