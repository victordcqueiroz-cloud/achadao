// Funções puras de animação: sem DOM, fáceis de testar.

/** Curva de saída cúbica; `t` é limitado a [0, 1]. */
export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/** Fração do preço de onde a contagem parte: o número sobe até o valor, mas nunca aparece como R$ 0,00. */
export const INICIO_CONTAGEM = 0.75;

/** Valor mostrado numa contagem animada que parte de `inicio` (fração do final); ao fim devolve o valor final exato. */
export function valorNaContagem(final: number, progresso: number, inicio = 0): number {
  if (progresso >= 1) return final;
  const de = final * inicio;
  return Math.round(de + (final - de) * easeOutCubic(progresso));
}

/** Até quando, desde a navegação, um preço já visível na primeira leitura ainda conta (depois disso a pessoa já o viu parado). */
export const JANELA_CONTAGEM_INICIAL_MS = 600;

/**
 * Decide se um preço que entrou em vista deve contar de zero.
 * Preços que aparecem depois (rolagem) sempre contam; os já visíveis na primeira leitura só
 * contam se a página ainda estiver na janela inicial, para não zerar um preço lido em conexão lenta.
 */
export function deveContar(primeiraLeitura: boolean, agoraMs: number): boolean {
  return !primeiraLeitura || agoraMs <= JANELA_CONTAGEM_INICIAL_MS;
}

export type EstadoDigitacao = { indice: number; letras: number; apagando: boolean };

/** Exemplos digitados no campo de busca (fonte única: Base.astro e os testes leem daqui). */
export const EXEMPLOS_BUSCA: readonly string[] = ["fone bluetooth", "air fryer"];

/** Movimento automático dura no máximo 5 s (restrição global); uma volta com estes tempos fica em ~4 s. */
export const MS_ESCREVER = 70;
export const MS_PAUSA = 800;
export const MS_APAGAR = 30;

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

/** Inclinação máxima do card, em graus (a +/-0,5 do retângulo, nas bordas). */
export const MAX_INCLINACAO_X = 10;
export const MAX_INCLINACAO_Y = 12;

const prender = (v: number): number => Math.min(0.5, Math.max(-0.5, v));

/**
 * Graus de rotação do card (o canto sob o ponteiro sobe) para um ponteiro no retângulo `r`. A posição relativa fica presa em +/-0,5:
 * um retângulo desatualizado (página rolada, card movido) nunca gira o card além do máximo.
 */
export function inclinacao(
  clientX: number,
  clientY: number,
  r: { left: number; top: number; width: number; height: number },
): { rx: number; ry: number } {
  const x = prender((clientX - r.left) / r.width - 0.5);
  const y = prender((clientY - r.top) / r.height - 0.5);
  // Sinais pensados para `rotateX(rx) rotateY(ry)` do CSS: rx > 0 afasta o topo e ry > 0 afasta a direita.
  // O canto sob o ponteiro tem que subir na direção da pessoa, então o topo pede rx < 0 e a direita pede ry < 0.
  return { rx: y * 2 * MAX_INCLINACAO_X, ry: -x * 2 * MAX_INCLINACAO_Y };
}
