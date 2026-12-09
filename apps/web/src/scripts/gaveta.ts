/**
 * Gaveta genérica sobre um <dialog>: no celular sobe de baixo; com a classe "gaveta-centro" (gaveta.css) vira janela
 * central de 64rem em diante. Quem usa só escreve o HTML (veja gaveta.css) e chama ligarGaveta.
 *
 *  - [data-fechar]: botão que dispensa; [data-alca]: alça que se arrasta para baixo.
 *  - Dispensar (×, fundo, Esc, arrastar) chama aoDispensar e fecha; fechar() só fecha (é o "confirmar").
 *  - O foco volta a quem abriu e o body trava a rolagem enquanto houver gaveta aberta.
 */
export type OpcoesGaveta = { aoDispensar?: () => void };
export type Gaveta = {
  abrir(origem?: HTMLElement): void;
  /** Fecha sem dispensar. Com `imediato`, sem animação (ex.: a tela mudou de tamanho). */
  fechar(imediato?: boolean): void;
};

const LIMITE_PX = 120; // arrastou mais que isso: fecha
const VELOCIDADE_PX_MS = 0.5; // ou soltou rápido (com pelo menos MIN_FLICK_PX): fecha
const MIN_FLICK_PX = 30;
const FALHA_MS = 500; // se o transitionend não vier, fecha mesmo assim

let abertas = 0;

export function ligarGaveta(dialogo: HTMLDialogElement, opcoes: OpcoesGaveta = {}): Gaveta {
  let origem: HTMLElement | null = null;
  let fechando = false;
  let travada = false;
  let temporizador: number | undefined; // espera da animação de saída
  let escuta: AbortController | null = null; // transitionend da saída

  const reduzido = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const travar = (): void => {
    if (travada) return;
    travada = true;
    abertas += 1;
    document.body.classList.add("gaveta-aberta");
  };
  const destravar = (): void => {
    if (!travada) return;
    travada = false;
    abertas = Math.max(0, abertas - 1);
    if (abertas === 0) document.body.classList.remove("gaveta-aberta");
  };

  const terminar = (): void => {
    window.clearTimeout(temporizador);
    escuta?.abort();
    escuta = null;
    fechando = false;
    dialogo.removeAttribute("data-fechando");
    if (dialogo.open) dialogo.close(); // o resto da limpeza roda no evento "close"
  };

  const fechar = (imediato = false): void => {
    if (!dialogo.open || fechando) return;
    if (imediato || reduzido()) return terminar();
    fechando = true;
    dialogo.removeAttribute("data-arrastando");
    dialogo.setAttribute("data-fechando", "");
    let feito = false;
    const fim = (): void => {
      if (feito) return;
      feito = true;
      terminar();
    };
    escuta = new AbortController();
    dialogo.addEventListener("transitionend", (e) => { if (e.target === dialogo) fim(); }, { signal: escuta.signal });
    temporizador = window.setTimeout(fim, FALHA_MS);
  };

  const dispensar = (): void => {
    if (!dialogo.open || fechando) return;
    opcoes.aoDispensar?.();
    fechar();
  };

  dialogo.addEventListener("cancel", (e) => {
    e.preventDefault(); // Esc: quem fecha somos nós, com a animação
    dispensar();
  });
  dialogo.addEventListener("click", (e) => {
    const alvo = e.target as Element | null;
    if (alvo === dialogo || alvo?.closest("[data-fechar]")) dispensar(); // o próprio dialog = o fundo
  });
  dialogo.addEventListener("close", () => {
    if (dialogo.open) return; // o "close" de uma saída antiga chega depois de um novo abrir()
    destravar();
    fechando = false;
    dialogo.removeAttribute("data-fechando");
    dialogo.removeAttribute("data-arrastando");
    dialogo.style.removeProperty("--arrasto");
    const volta = origem;
    origem = null;
    if (volta?.isConnected) volta.focus({ preventScroll: true });
    else {
      // Quem abriu saiu da página (ex.: o card foi redesenhado em /salvos): o foco vai para o título, não se perde no <body>.
      const alvo = document.querySelector<HTMLElement>("[data-salvos-titulo]") ?? document.querySelector<HTMLElement>("main h1, h1");
      if (alvo) {
        if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
        alvo.focus({ preventScroll: true });
      }
    }
  });

  // Arrastar a alça para baixo.
  for (const alca of dialogo.querySelectorAll<HTMLElement>("[data-alca]")) {
    let y0: number | null = null;
    let t0 = 0;
    let dy = 0;
    alca.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      y0 = e.clientY;
      t0 = e.timeStamp;
      dy = 0;
      dialogo.setAttribute("data-arrastando", "");
      alca.setPointerCapture(e.pointerId);
    });
    alca.addEventListener("pointermove", (e) => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      dialogo.style.setProperty("--arrasto", `${dy}px`);
    });
    const soltar = (e: PointerEvent): void => {
      if (y0 === null) return;
      y0 = null;
      dialogo.removeAttribute("data-arrastando");
      const rapido = dy >= MIN_FLICK_PX && dy / Math.max(1, e.timeStamp - t0) > VELOCIDADE_PX_MS;
      if (e.type !== "pointercancel" && (dy > LIMITE_PX || rapido)) dispensar();
      else dialogo.style.removeProperty("--arrasto"); // volta ao lugar
    };
    alca.addEventListener("pointerup", soltar);
    alca.addEventListener("pointercancel", soltar);
  }

  return {
    abrir(quem) {
      if (fechando) terminar();
      if (dialogo.open) return;
      origem = quem ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      dialogo.showModal();
      travar();
    },
    fechar,
  };
}
