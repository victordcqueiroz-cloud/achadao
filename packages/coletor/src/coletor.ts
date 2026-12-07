import type { Loja, OfertaColetada } from "@achadao/core";

export interface Coletor {
  loja: Loja;
  coletar(): Promise<OfertaColetada[]>;
}
