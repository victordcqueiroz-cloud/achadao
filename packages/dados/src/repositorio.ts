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
  /** `historico` é o histórico completo já compactado da oferta. */
  salvar(o: OfertaSalva): Promise<void>;
  marcarIndisponivel(ids: string[], em: Date): Promise<void>;
  listarPublicas(): Promise<OfertaSalva[]>;
}
