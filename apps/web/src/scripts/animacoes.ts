import { proximoPlaceholder, type EstadoDigitacao } from "../lib/animacao";

const PADRAO = "Buscar ofertas";

/** Falso quando a pessoa pediu menos movimento; nesse caso nenhuma animação em JS roda. */
export function movimentoPermitido(): boolean {
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Digita cada exemplo uma vez (uma volta só, para respeitar WCAG 2.2.2) e termina em "Buscar ofertas"; para com foco ou texto. */
export function iniciarPlaceholder(campo: HTMLInputElement, exemplos: readonly string[]): void {
  if (!movimentoPermitido() || exemplos.length === 0) return;

  let estado: EstadoDigitacao = { indice: 0, letras: 0, apagando: false };
  let concluido = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  const parar = (): void => {
    clearTimeout(temporizador);
    temporizador = undefined;
    campo.placeholder = PADRAO;
  };
  const passo = (): void => {
    if (document.activeElement === campo || campo.value !== "") return parar();
    const proximo = proximoPlaceholder(estado, exemplos);
    const deuVolta = estado.apagando && !proximo.estado.apagando && proximo.estado.indice === 0;
    estado = proximo.estado;
    if (deuVolta) {
      concluido = true;
      return parar();
    }
    campo.placeholder = proximo.texto;
    temporizador = setTimeout(passo, proximo.esperaMs);
  };
  const retomar = (): void => {
    if (!concluido && temporizador === undefined && campo.value === "") passo();
  };

  campo.addEventListener("focus", parar);
  campo.addEventListener("input", () => {
    if (campo.value !== "") parar();
  });
  campo.addEventListener("blur", retomar);
  passo();
}

function iniciar(): void {
  const campo = document.querySelector<HTMLInputElement>("#busca-campo");
  if (!campo) return;
  try {
    const exemplos: unknown = JSON.parse(campo.dataset["exemplos"] ?? "[]");
    if (Array.isArray(exemplos)) iniciarPlaceholder(campo, exemplos.filter((e): e is string => typeof e === "string"));
  } catch {
    // exemplos inválidos: o placeholder fica no padrão
  }
}

iniciar();
