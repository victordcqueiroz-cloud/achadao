export type Loja = "shopee" | "mercadolivre" | "exemplo";
export type PontoPreco = { em: Date; preco: number };
export type Selo = "formacao" | "menor_preco" | "maquiado" | "normal";
export type ResultadoSelo = {
  selo: Selo;
  descontoReal: number | null;
  precoTipico: number | null;
};
