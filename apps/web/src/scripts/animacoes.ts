import { INICIO_CONTAGEM, deveContar, inclinacao, proximoPlaceholder, valorNaContagem, type EstadoDigitacao } from "../lib/animacao";
import { formatarPreco } from "../lib/formato";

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

/**
 * O ponteiro está sobre um botão do card (o coração) ou sobre a pílula "Ver oferta"?
 * O link do título cobre o card inteiro, inclusive a pílula (decorativa), então ela é conferida pelo ponto.
 */
export function sobreControle(card: HTMLElement, e: PointerEvent | MouseEvent): boolean {
  if (e.target instanceof Element && e.target.closest("button")) return true;
  const ver = card.querySelector<HTMLElement>(".ver");
  if (!ver) return false;
  const v = ver.getBoundingClientRect();
  return e.clientX >= v.left && e.clientX <= v.right && e.clientY >= v.top && e.clientY <= v.bottom;
}

/**
 * Inclina o card na direção do ponteiro (--rx/--ry via CSSOM); só com mouse e movimento permitido.
 * O retângulo é lido uma vez na entrada (o card já inclinado devolveria um retângulo deformado) e acompanha a
 * rolagem da página: a cada scroll ele é recalculado somando o quanto a página andou, sem medir o card inclinado.
 */
const inclinados = new WeakSet<HTMLElement>();

export function iniciarInclinacao(): void {
  if (!movimentoPermitido() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  document.querySelectorAll<HTMLElement>(".card").forEach((card) => {
    // Pode ser chamada de novo (cards montados depois): cada card é ligado uma vez só.
    if (inclinados.has(card)) return;
    inclinados.add(card);
    let r: DOMRect | null = null;
    let rolagemX = 0;
    let rolagemY = 0;
    const aoRolar = (): void => {
      if (!r) return;
      r = new DOMRect(r.left - (window.scrollX - rolagemX), r.top - (window.scrollY - rolagemY), r.width, r.height);
      rolagemX = window.scrollX;
      rolagemY = window.scrollY;
    };
    const medir = (): DOMRect => {
      rolagemX = window.scrollX;
      rolagemY = window.scrollY;
      return card.getBoundingClientRect();
    };
    card.addEventListener("pointerenter", () => {
      r = medir();
      window.addEventListener("scroll", aoRolar, { passive: true });
    });
    card.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      r ??= medir();
      if (r.width === 0 || r.height === 0) return;
      // Sobre o coração ou "Ver oferta" o card endireita: o botão que a pessoa vai tocar não pode se mexer debaixo do mouse.
      if (sobreControle(card, e)) return endireitar();
      card.classList.remove("reto");
      const { rx, ry } = inclinacao(e.clientX, e.clientY, r);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    });
    const endireitar = (): void => {
      card.classList.add("reto");
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    };
    card.addEventListener("pointerover", (e) => {
      if (e.pointerType === "mouse" && sobreControle(card, e)) endireitar();
    });
    // Ao sair do botão, o próximo pointermove volta a calcular a inclinação.
    card.addEventListener("pointerout", (e) => {
      if (e.pointerType === "mouse" && e.target instanceof Element && e.target.closest("button")) card.classList.remove("reto");
    });
    card.addEventListener("pointerleave", () => {
      r = null;
      card.classList.remove("reto");
      window.removeEventListener("scroll", aoRolar);
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    });
  });
}

/** Onda no ponto do clique em "Ver oferta". Não chama preventDefault: o clique segue navegando. */
export function iniciarOnda(): void {
  if (!movimentoPermitido()) return;
  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    const card = e.target.closest(".card");
    const ver = card?.querySelector<HTMLElement>(".ver");
    if (!ver) return;
    const r = ver.getBoundingClientRect();
    // O link do título cobre o card inteiro, então o alvo do clique é o link: confere pelo ponto.
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    const onda = document.createElement("span");
    onda.className = "onda";
    onda.style.setProperty("left", `${e.clientX - r.left}px`);
    onda.style.setProperty("top", `${e.clientY - r.top}px`);
    ver.appendChild(onda);
    setTimeout(() => onda.remove(), 650);
  });
}

const DURACAO_CONTAGEM_MS = 700;

/** Conta cada preço de 75% até o valor (nunca mostra R$ 0,00), uma vez, quando 40% dele aparece (os já visíveis só se a página acabou de abrir). Só troca textContent (nada de style inline). */
export function iniciarContagem(): void {
  if (!movimentoPermitido() || typeof IntersectionObserver === "undefined") return;
  let primeiraLeitura = true;
  const observador = new IntersectionObserver(
    (entradas) => {
      const inicial = primeiraLeitura;
      primeiraLeitura = false;
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        observador.unobserve(entrada.target);
        if (!deveContar(inicial, performance.now())) continue; // já estava na tela há tempo: não zera
        const alvo = entrada.target as HTMLElement;
        const final = Number(alvo.dataset["contar"]);
        if (!Number.isFinite(final)) continue;
        const inicio = performance.now();
        const passo = (agora: number): void => {
          const t = Math.min(agora - inicio, DURACAO_CONTAGEM_MS);
          alvo.textContent = formatarPreco(valorNaContagem(final, t / DURACAO_CONTAGEM_MS, INICIO_CONTAGEM));
          if (t < DURACAO_CONTAGEM_MS) requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
      }
    },
    { threshold: 0.4 },
  );
  document.querySelectorAll<HTMLElement>("[data-contar]").forEach((n) => observador.observe(n));
}

const CORES_CONFETE = ["--preco", "--destaque", "--desconto-real", "--texto"] as const;
const QUANTIDADE_CONFETE = 10;

/** Solta confete de dentro do botão. Cada pedaço nasce no clique e sai do DOM em 650 ms. */
export function soltarConfete(alvo: HTMLElement): void {
  if (!movimentoPermitido()) return;
  for (let i = 0; i < QUANTIDADE_CONFETE; i++) {
    const angulo = (i / QUANTIDADE_CONFETE) * Math.PI * 2 + Math.random() * 0.4;
    const raio = 22 + Math.random() * 10;
    const pedaco = document.createElement("span");
    pedaco.className = "confete";
    pedaco.style.setProperty("--x", `${(Math.cos(angulo) * raio).toFixed(1)}px`);
    pedaco.style.setProperty("--y", `${(Math.sin(angulo) * raio).toFixed(1)}px`);
    pedaco.style.setProperty("background", `var(${CORES_CONFETE[i % CORES_CONFETE.length]})`);
    alvo.appendChild(pedaco);
    setTimeout(() => pedaco.remove(), 650);
  }
}

function iniciar(): void {
  iniciarInclinacao();
  iniciarOnda();
  iniciarContagem();
  const campo = document.querySelector<HTMLInputElement>("#q");
  if (!campo) return;
  try {
    const exemplos: unknown = JSON.parse(campo.dataset["exemplos"] ?? "[]");
    if (Array.isArray(exemplos)) iniciarPlaceholder(campo, exemplos.filter((e): e is string => typeof e === "string"));
  } catch {
    // exemplos inválidos: o placeholder fica no padrão
  }
}

iniciar();
