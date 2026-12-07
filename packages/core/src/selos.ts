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

type PrecoDoDia = { dia: string; preco: number };

/**
 * Um valor por dia civil de Manaus: o menor preço do dia. Assim um dia com muitas leituras
 * (os últimos 7 dias guardam todas) pesa o mesmo que um dia compactado (só o menor preço).
 */
function precosDiarios(pontos: PontoPreco[]): PrecoDoDia[] {
  const porDia = new Map<string, number>();
  for (const p of pontos) {
    const dia = diaCivilManaus(p.em);
    const atual = porDia.get(dia);
    if (atual === undefined || p.preco < atual) porDia.set(dia, p.preco);
  }
  return [...porDia].map(([dia, preco]) => ({ dia, preco })).sort((a, b) => a.dia.localeCompare(b.dia));
}

function teveAltaPrevia(precoAtual: number, diarios: PrecoDoDia[], agora: Date): boolean {
  const corte = diaCivilManaus(new Date(agora.getTime() - DIAS_ALTA_PREVIA * DIA_MS));
  const recentes = diarios.filter((d) => d.dia >= corte).map((d) => d.preco);
  const anteriores = diarios.filter((d) => d.dia < corte).map((d) => d.preco);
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
  const diarios = precosDiarios(janela);

  if (diarios.length < DIAS_MINIMOS) {
    return { selo: "formacao", descontoReal: null, precoTipico: null };
  }

  const precos = diarios.map((d) => d.preco);
  const precoTipico = mediana(precos);
  const descontoReal = Math.max(0, Math.round(((precoTipico - precoAtual) / precoTipico) * 100));
  const maior = Math.max(...precos);
  const menor = Math.min(...precos);

  if (precoDe !== null && precoDe > maior * (1 + LIMITE_DE_INFLADO)) {
    return { selo: "maquiado", descontoReal, precoTipico, motivo: "de_inflado" };
  }
  if (teveAltaPrevia(precoAtual, diarios, agora)) {
    return { selo: "maquiado", descontoReal, precoTipico, motivo: "alta_previa" };
  }
  if (precoAtual <= menor) return { selo: "menor_preco", descontoReal, precoTipico };
  return { selo: "normal", descontoReal, precoTipico };
}
