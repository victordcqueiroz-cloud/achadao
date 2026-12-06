import type { Loja, OfertaColetada, PontoPreco, ResultadoSelo } from "@achadao/core";

export type OfertaSalva = OfertaColetada & {
  id: string;
  slug: string;
  selo: ResultadoSelo;
  ultimaConferencia: Date;
  historico: PontoPreco[];
};

export interface RepositorioOfertas {
  listarPorLoja(loja: Loja): Promise<OfertaSalva[]>;
  /**
   * Contrato: para um (loja, idNaLoja) já existente o chamador deve reutilizar o `id` salvo
   * (obtido via listarPorLoja); trocar a chave primária quebraria a FK de historico_precos.
   * Oferta nova: o chamador gera o id (crypto.randomUUID).
   */
  /**
   * `historico` é o histórico completo já compactado da oferta: substitui o guardado
   * (pontos que não estão nele são apagados).
   */
  salvar(o: OfertaSalva): Promise<void>;
  marcarIndisponivel(ids: string[], em: Date): Promise<void>;
  listarPublicas(): Promise<OfertaSalva[]>;
}
