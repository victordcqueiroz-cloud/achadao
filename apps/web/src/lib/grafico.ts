export const LARGURA = 600;
export const ALTURA = 240;
const MARGEM = { topo: 24, direita: 16, base: 28, esquerda: 16 };

export type Geometria = {
  pontos: string;
  ultimo: { x: number; y: number };
  yMediana: number | null;
};

/** Calcula os pontos do gráfico em coordenadas do viewBox (tempo no eixo x, preço no y). */
export function calcularGeometria(
  historico: { em: string; preco: number }[],
  mediana: number | null,
): Geometria | null {
  if (historico.length < 2) return null;
  const tempos = historico.map((p) => Date.parse(p.em));
  const precos = historico.map((p) => p.preco);
  const t0 = Math.min(...tempos);
  const t1 = Math.max(...tempos);
  const comMediana = mediana === null ? precos : [...precos, mediana];
  let min = Math.min(...comMediana);
  let max = Math.max(...comMediana);
  if (max === min) {
    min -= 1;
    max += 1;
  }
  const larg = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const alt = ALTURA - MARGEM.topo - MARGEM.base;
  const x = (t: number) => MARGEM.esquerda + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * larg);
  const y = (v: number) => MARGEM.topo + (1 - (v - min) / (max - min)) * alt;
  const pts = historico.map((p, i) => ({ x: x(tempos[i]!), y: y(p.preco) }));
  return {
    pontos: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
    ultimo: pts.at(-1)!,
    yMediana: mediana === null ? null : y(mediana),
  };
}
