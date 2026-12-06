import type { Loja } from "./tipos";

export type DadosLoja = { nome: string; preposicao: "na" | "no" };

/** Nome para mostrar e a preposição certa ("na Shopee", "no Mercado Livre"). Nunca mostrar o id cru. */
export const LOJAS: Record<Loja, DadosLoja> = {
  shopee: { nome: "Shopee", preposicao: "na" },
  mercadolivre: { nome: "Mercado Livre", preposicao: "no" },
  exemplo: { nome: "Loja de exemplo", preposicao: "na" },
};

const DESCONHECIDA: DadosLoja = { nome: "Loja parceira", preposicao: "na" };

function dados(loja: string): DadosLoja {
  return Object.hasOwn(LOJAS, loja) ? LOJAS[loja as Loja] : DESCONHECIDA;
}

export const nomeLoja = (loja: string): string => dados(loja).nome;
export const naLoja = (loja: string): string => `${dados(loja).preposicao} ${dados(loja).nome}`;
