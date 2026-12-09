import type { OfertaPublica } from "@achadao/dados";

type ResultadoSelo = OfertaPublica["selo"];
export type ExemploSelo = { chave: string; selo: ResultadoSelo; precoDe: number | null; explicacao: string };

// Exemplos só para explicar cada selo: valores inventados e rotulados "Exemplo". Nenhum é uma oferta do site.
export const EXEMPLOS_SELO: ExemploSelo[] = [
  { chave: "menor", selo: { selo: "menor_preco", descontoReal: 28, precoTipico: 100 }, precoDe: null, explicacao: "O preço de hoje é o mais baixo dos últimos 60 dias e está abaixo do preço típico." },
  { chave: "real", selo: { selo: "normal", descontoReal: 12, precoTipico: 100 }, precoDe: null, explicacao: "O preço de hoje está abaixo do que esse produto costuma custar, sem ser o menor do período." },
  { chave: "inflado", selo: { selo: "maquiado", descontoReal: 4, precoTipico: 100, motivo: "de_inflado" }, precoDe: 150, explicacao: "A loja aumentou o preço “de” para parecer desconto. Mostramos o desconto real, calculado sobre o preço típico." },
  { chave: "previa", selo: { selo: "maquiado", descontoReal: 0, precoTipico: 100, motivo: "alta_previa" }, precoDe: null, explicacao: "O preço subiu pouco antes da queda, então o desconto anunciado não se sustenta no histórico." },
  { chave: "formacao", selo: { selo: "formacao", descontoReal: null, precoTipico: null }, precoDe: null, explicacao: "Ainda não temos dias suficientes de histórico para dizer se é desconto de verdade." },
  { chave: "normal", selo: { selo: "normal", descontoReal: 0, precoTipico: 100 }, precoDe: null, explicacao: "O preço está no nível de sempre: sem desconto real, mas também sem maquiagem." },
];
