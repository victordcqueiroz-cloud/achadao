const OFFSET_MANAUS_MS = -4 * 60 * 60 * 1000; // UTC-4, sem horário de verão

/** Dia civil (YYYY-MM-DD) de um instante no fuso America/Manaus. */
export function diaCivilManaus(data: Date): string {
  return new Date(data.getTime() + OFFSET_MANAUS_MS).toISOString().slice(0, 10);
}
