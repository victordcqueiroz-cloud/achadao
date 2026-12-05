import {
  DIAS_ALTA_PREVIA,
  DIAS_JANELA,
  DIAS_MINIMOS,
  LIMITE_ALTA_PREVIA,
  LIMITE_DE_INFLADO,
} from "./config";
import { diaCivilManaus } from "./dia";
import type { PontoPreco, ResultadoSelo } from "./tipos";

const DIA_MS = 24 * 60 * 60 * 1000;

export function mediana(valores: number[]): number {
  if (valores.length === 0) throw new Error("mediana de lista vazia");
  const o = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(o.length / 2);
  return o.length % 2 === 1 ? o[meio]! : (o[meio - 1]! + o[meio]!) / 2;
}

function teveAltaPrevia(precoAtual: number, janela: PontoPreco[], agora: Date): boolean {
  const corte = agora.getTime() - DIAS_ALTA_PREVIA * DIA_MS;
  const recentes = janela.filter((p) => p.em.getTime() >= corte).map((p) => p.preco);
  const anteriores = janela.filter((p) => p.em.getTime() < corte).map((p) => p.preco);
  if (recentes.length === 0 || anteriores.length === 0) return false;
  const medRecente = mediana(recentes);
  const medAnterior = mediana(anteriores);
  return (medRecente - medAnterior) / medAnterior > LIMITE_ALTA_PREVIA && precoAtual <= medRecente;
}

export function calcularSelo(
  precoAtual: number,
  precoDe: number | null,
  historico: PontoPreco[],
  agora: Date,
): ResultadoSelo {
  const inicio = agora.getTime() - DIAS_JANELA * DIA_MS;
  const janela = historico.filter((p) => p.em.getTime() >= inicio && p.em.getTime() <= agora.getTime());
  const diasDistintos = new Set(janela.map((p) => diaCivilManaus(p.em))).size;

  if (diasDistintos < DIAS_MINIMOS) {
    return { selo: "formacao", descontoReal: null, precoTipico: null };
  }

  const precos = janela.map((p) => p.preco);
  const precoTipico = mediana(precos);
  const descontoReal = Math.max(0, Math.round(((precoTipico - precoAtual) / precoTipico) * 100));
  const maior = Math.max(...precos);
  const menor = Math.min(...precos);

  const inflado = precoDe !== null && precoDe > maior * (1 + LIMITE_DE_INFLADO);
  if (inflado || teveAltaPrevia(precoAtual, janela, agora)) {
    return { selo: "maquiado", descontoReal, precoTipico };
  }
  if (precoAtual <= menor) return { selo: "menor_preco", descontoReal, precoTipico };
  return { selo: "normal", descontoReal, precoTipico };
}
