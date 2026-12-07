// Funções puras de animação: sem DOM, fáceis de testar.

/** Curva de saída cúbica; `t` é limitado a [0, 1]. */
export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/** Valor mostrado numa contagem animada; ao fim devolve o valor final exato. */
export function valorNaContagem(final: number, progresso: number): number {
  if (progresso >= 1) return final;
  return Math.round(final * easeOutCubic(progresso));
}

export type EstadoDigitacao = { indice: number; letras: number; apagando: boolean };

const MS_ESCREVER = 90;
const MS_PAUSA = 1400;
const MS_APAGAR = 40;

/** Próximo passo do placeholder que digita e apaga exemplos em ciclo. */
export function proximoPlaceholder(
  estado: EstadoDigitacao,
  exemplos: readonly string[],
): { estado: EstadoDigitacao; texto: string; esperaMs: number } {
  const exemplo = exemplos[estado.indice % exemplos.length] ?? "";
  const monta = (e: EstadoDigitacao, esperaMs: number) => ({
    estado: e,
    texto: "Buscar " + (exemplos[e.indice] ?? "").slice(0, e.letras),
    esperaMs,
  });

  if (!estado.apagando) {
    const letras = Math.min(estado.letras + 1, exemplo.length);
    if (letras >= exemplo.length) {
      return monta({ indice: estado.indice, letras, apagando: true }, MS_PAUSA);
    }
    return monta({ indice: estado.indice, letras, apagando: false }, MS_ESCREVER);
  }

  const letras = Math.max(estado.letras - 1, 0);
  if (letras === 0) {
    return monta({ indice: (estado.indice + 1) % exemplos.length, letras: 0, apagando: false }, MS_APAGAR);
  }
  return monta({ indice: estado.indice, letras, apagando: true }, MS_APAGAR);
}
