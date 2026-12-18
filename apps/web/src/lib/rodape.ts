import { LOJAS, type Loja } from "@achadao/core";

const ORDEM = Object.keys(LOJAS).filter((l) => l !== "exemplo") as Loja[];

/** "da Shopee", "do Mercado Livre". */
const daLoja = (l: Loja) => `${LOJAS[l].preposicao === "no" ? "do" : "da"} ${LOJAS[l].nome}`;

/**
 * Frase do rodapé com as lojas que têm oferta no site agora: o texto nunca promete loja que não está lá.
 * Sem loja conhecida (catálogo vazio ou demonstração), fala de "lojas parceiras".
 */
export function textoRodape(lojasDasOfertas: Iterable<string>): string {
  const presentes = new Set(lojasDasOfertas);
  const lojas = ORDEM.filter((l) => presentes.has(l)).map(daLoja);
  const quais =
    lojas.length === 0 ? "das lojas parceiras" : lojas.length === 1 ? lojas[0] : `${lojas.slice(0, -1).join(", ")} e ${lojas.at(-1)}`;
  return `Ofertas ${quais} com o histórico de preço de 60 dias, para você saber se o desconto é de verdade.`;
}
