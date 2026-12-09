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

/**
 * Põe o aviso na camada de cima. Com um <dialog> modal aberto (a ficha), o resto da página fica inerte e por baixo:
 * o aviso entra no próprio dialog (assim o "Desfazer" funciona) e vira popover, que fica acima do dialog e fora do
 * transform e do overflow dele. Quando o dialog fecha, o aviso volta para o body.
 */
/** O dialog modal aberto mais alto. Sem suporte a :modal (navegador antigo, que lança SyntaxError), vale qualquer dialog aberto. */
function dialogoModal(): HTMLDialogElement | null {
  const abertos = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")];
  try {
    return abertos.filter((d) => d.matches(":modal")).at(-1) ?? null;
  } catch {
    return abertos.at(-1) ?? null;
  }
}

function levarParaCima(caixa: HTMLElement): void {
  const pai = dialogoModal() ?? document.body;
  if (caixa.parentElement !== pai) pai.append(caixa);
  if (typeof caixa.showPopover !== "function") return; // sem popover: continua fixo, com z-index
  try {
    // Mudar de pai fecha o popover; reabrir depois de o dialog abrir põe o aviso acima dele.
    if (!caixa.matches(":popover-open")) caixa.showPopover();
  } catch {
    // popover indisponível: fica como estava
  }
}

// O evento "close" não sobe, mas passa pela captura do document.
document.addEventListener(
  "close",
  (e) => {
    const caixa = document.querySelector<HTMLElement>(".aviso-flutuante");
    if (!caixa || !(e.target instanceof HTMLDialogElement) || !e.target.contains(caixa)) return;
    levarParaCima(caixa);
  },
  true,
);

/** Mostra um aviso curto (3,2 s) no canto da tela. Com `desfazer`, ganha o botão "Desfazer", que chama a função e fecha. */
export function mostrarAviso(texto: string, desfazer?: () => void): void {
  const caixa = document.querySelector<HTMLElement>(".aviso-flutuante");
  const alvo = caixa?.querySelector<HTMLElement>("[data-aviso-texto]");
  const botao = caixa?.querySelector<HTMLButtonElement>("[data-aviso-desfazer]");
  if (!caixa || !alvo || !botao) return;
  const jaAberto = caixa.classList.contains("aberto");
  levarParaCima(caixa);
  if (!jaAberto) void caixa.offsetWidth; // o popover pode ter acabado de abrir: o reflow garante a entrada animada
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

// Já na camada de cima desde o início (invisível até haver aviso): a região "status" existe antes do primeiro texto.
const caixaInicial = document.querySelector<HTMLElement>(".aviso-flutuante");
if (caixaInicial) levarParaCima(caixaInicial);
