export type Loja = "shopee" | "mercadolivre" | "exemplo";
export type PontoPreco = { em: Date; preco: number };
export type Selo = "formacao" | "menor_preco" | "maquiado" | "normal";
/** Por que o desconto é maquiado: preço "de" inflado ou alta do preço antes da queda. */
export type MotivoMaquiado = "de_inflado" | "alta_previa";
export type ResultadoSelo = {
  selo: Selo;
  descontoReal: number | null;
  precoTipico: number | null;
  /** Só existe quando o selo é "maquiado". */
  motivo?: MotivoMaquiado;
};
