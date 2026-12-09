// Segurar o card para salvar: tempos e curvas puras (sem DOM).

/** Quanto o dedo precisa ficar parado antes de a água aparecer (um toque normal é bem mais curto). */
export const SEGURAR_ESPERA_MS = 140;
/** Tempo para a água encher o card, contado a partir de quando ela aparece. */
export const SEGURAR_DURACAO_MS = 750;
/** Quanto o ponteiro pode andar durante o segurar antes de cancelar (a pessoa quer rolar ou arrastar). */
export const SEGURAR_TOLERANCIA_PX = 10;

/** Nível da água, de 0 a 1, `msDesdeInicio` depois de a água aparecer. Linear e preso nos dois lados. */
export function nivelAgua(msDesdeInicio: number, duracaoMs = SEGURAR_DURACAO_MS): number {
  return Math.min(1, Math.max(0, msDesdeInicio / duracaoMs));
}

/** Nível que sobra `msDesdeSoltar` depois de soltar antes de encher: desce em linha reta até 0 em `duracaoMs`, qualquer que seja o nível de partida. */
export function escoar(nivel: number, msDesdeSoltar: number, duracaoMs = 220): number {
  return nivel * (1 - Math.min(1, Math.max(0, msDesdeSoltar) / duracaoMs));
}
