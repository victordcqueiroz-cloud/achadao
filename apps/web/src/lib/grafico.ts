export const LARGURA = 600;
export const ALTURA = 240;
const MARGEM = { topo: 12, direita: 16, base: 28, esquerda: 64 };
const FUSO = "America/Sao_Paulo";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export type Geometria = {
  pontos: string;
  ultimo: { x: number; y: number };
  yMediana: number | null;
  ticksY: { y: number; rotulo: string }[];
  ticksX: { x: number; rotulo: string; ancora: "start" | "middle" | "end" }[];
  menor: { x: number; y: number; preco: number; dia: string } | null;
  dias: { x: number; y: number; dia: string; preco: number }[];
  area: { esquerda: number; direita: number; topo: number; base: number };
};

const formatadorDia = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });

/** Uma entrada por dia do calendário de São Paulo, com o último preço conferido no dia, em ordem crescente. */
export function porDia(historico: { em: string; preco: number }[]): { dia: string; preco: number }[] {
  const ordenado = [...historico].sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
  const mapa = new Map<string, number>();
  for (const p of ordenado) mapa.set(formatadorDia.format(new Date(p.em)), p.preco);
  return [...mapa].map(([dia, preco]) => ({ dia, preco }));
}

/** "9 nov", ou "hoje" para o último dia. */
export function rotuloDia(diaIso: string, ehUltimo: boolean): string {
  if (ehUltimo) return "hoje";
  const [, m = "1", d = "1"] = diaIso.split("-");
  return `${Number(d)} ${MESES[Number(m) - 1] ?? ""}`;
}

const diaMs = (dia: string): number => Date.parse(`${dia}T00:00:00Z`);

/** Calcula o desenho do gráfico em coordenadas do viewBox (data no eixo x, preço no y, um ponto por dia). */
export function calcularGeometria(
  historico: { em: string; preco: number }[],
  mediana: number | null,
): Geometria | null {
  const lista = porDia(historico);
  if (lista.length < 2) return null;
  const precos = lista.map((p) => p.preco);
  const lo = Math.min(...(mediana === null ? precos : [...precos, mediana]));
  const hi = Math.max(...(mediana === null ? precos : [...precos, mediana]));
  const folga = (hi - lo) * 0.12 || 1;
  const min = lo - folga;
  const max = hi + folga;
  const t0 = diaMs(lista[0]!.dia);
  const t1 = diaMs(lista.at(-1)!.dia);
  const area = { esquerda: MARGEM.esquerda, direita: LARGURA - MARGEM.direita, topo: MARGEM.topo, base: ALTURA - MARGEM.base };
  const x = (dia: string) => area.esquerda + ((diaMs(dia) - t0) / (t1 - t0)) * (area.direita - area.esquerda);
  const y = (v: number) => area.topo + (1 - (v - min) / (max - min)) * (area.base - area.topo);
  const dias = lista.map((p) => ({ x: x(p.dia), y: y(p.preco), dia: p.dia, preco: p.preco }));
  const n = dias.length;
  // Até 4 rótulos, posicionados pelo TEMPO (0, 1/3, 2/3, fim do intervalo real) no dia mais próximo; dias repetidos viram um rótulo só.
  const idx: number[] = [];
  for (const f of [0, 1 / 3, 2 / 3, 1]) {
    const alvo = t0 + f * (t1 - t0);
    let melhor = 0;
    for (let i = 1; i < n; i++) if (Math.abs(diaMs(lista[i]!.dia) - alvo) < Math.abs(diaMs(lista[melhor]!.dia) - alvo)) melhor = i;
    if (!idx.includes(melhor)) idx.push(melhor);
  }
  const ticksX = idx.map((i, k) => ({
    x: dias[i]!.x,
    rotulo: rotuloDia(dias[i]!.dia, i === n - 1),
    ancora: (k === 0 ? "start" : k === idx.length - 1 ? "end" : "middle") as "start" | "middle" | "end",
  }));
  const ticksY = [lo, (lo + hi) / 2, hi].map((v) => ({ y: y(v), rotulo: `R$ ${Math.round(v)}` }));
  const iMin = precos.indexOf(Math.min(...precos));
  const m = dias[iMin]!;
  return {
    pontos: dias.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
    ultimo: dias.at(-1)!,
    yMediana: mediana === null ? null : y(mediana),
    ticksY,
    ticksX,
    menor: iMin === n - 1 ? null : { x: m.x, y: m.y, preco: m.preco, dia: m.dia },
    dias,
    area,
  };
}
