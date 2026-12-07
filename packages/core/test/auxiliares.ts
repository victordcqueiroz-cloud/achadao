export const agora = new Date("2026-12-05T12:00:00-04:00");
const DIA = 24 * 60 * 60 * 1000;

export function diasAtras(n: number): Date {
  return new Date(agora.getTime() - n * DIA);
}

/** Repete `valor` n vezes. */
export function serie(n: number, valor: number): number[] {
  return Array.from({ length: n }, () => valor);
}

/** Um ponto por dia, começando em `inicio`. */
export function pontosDiarios(precos: number[], inicio: Date) {
  return precos.map((preco, i) => ({ em: new Date(inicio.getTime() + i * DIA), preco }));
}
