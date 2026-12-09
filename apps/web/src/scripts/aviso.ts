const DURACAO_MS = 3200;

let temporizador: ReturnType<typeof setTimeout> | undefined;
let limpeza: ReturnType<typeof setTimeout> | undefined;

function fechar(): void {
  clearTimeout(temporizador);
  temporizador = undefined;
  const caixa = document.querySelector<HTMLElement>(".aviso-flutuante");
  if (!caixa) return;
  caixa.classList.remove("aberto");
  const botao = caixa.querySelector<HTMLButtonElement>("[data-aviso-desfazer]");
  if (botao) {
    botao.hidden = true; // fora do foco e da árvore de acessibilidade enquanto fechado
    botao.onclick = null;
  }
  // O texto só sai depois da transição de fechar; um aviso novo antes disso cancela a limpeza.
  clearTimeout(limpeza);
  limpeza = setTimeout(() => {
    const texto = caixa.querySelector("[data-aviso-texto]");
    if (texto && !caixa.classList.contains("aberto")) texto.textContent = "";
  }, 400);
}

/** Mostra um aviso curto (3,2 s) no canto da tela. Com `desfazer`, ganha o botão "Desfazer", que chama a função e fecha. */
export function mostrarAviso(texto: string, desfazer?: () => void): void {
  const caixa = document.querySelector<HTMLElement>(".aviso-flutuante");
  const alvo = caixa?.querySelector<HTMLElement>("[data-aviso-texto]");
  const botao = caixa?.querySelector<HTMLButtonElement>("[data-aviso-desfazer]");
  if (!caixa || !alvo || !botao) return;
  clearTimeout(temporizador);
  clearTimeout(limpeza);
  alvo.textContent = texto;
  botao.hidden = !desfazer;
  botao.onclick = desfazer
    ? () => {
        fechar();
        desfazer();
      }
    : null;
  caixa.classList.add("aberto");
  temporizador = setTimeout(fechar, DURACAO_MS);
}
