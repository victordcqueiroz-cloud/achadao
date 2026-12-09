import { escoar, nivelAgua, SEGURAR_DURACAO_MS, SEGURAR_ESPERA_MS, SEGURAR_TOLERANCIA_PX } from "../lib/segurar";
import { sobreControle } from "./animacoes";
import { alternarFavorito, lerFavoritos } from "./favoritos";
import { mostrarAviso } from "./aviso";

const CHAVE_DICA = "achadao:dica-segurar";
const DICA_ESPERA_MS = 1800;
const SVG_NS = "http://www.w3.org/2000/svg";
const ONDA = "M0 9 Q25 {c} 50 9 T100 9 T150 9 T200 9 V18 H0Z";

type Segurando = {
  card: HTMLElement;
  slug: string;
  x: number;
  y: number;
  timer: ReturnType<typeof setTimeout> | undefined;
  agua: HTMLElement | null;
  inicio: number;
  raf: number;
  cheia: boolean;
};

let atual: Segurando | null = null;
let dicaVista = false;
/** Até quando o próximo clique, o que vem ao soltar depois de encher, deve ser engolido. */
let engolirAte = 0;
let engolirCard: HTMLElement | null = null;

function criarOnda(classe: string, curva: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", `onda ${classe}`);
  svg.setAttribute("viewBox", "0 0 200 18");
  svg.setAttribute("preserveAspectRatio", "none");
  const caminho = document.createElementNS(SVG_NS, "path");
  caminho.setAttribute("d", ONDA.replace("{c}", String(curva)));
  svg.appendChild(caminho);
  return svg;
}

function criarAgua(jaSalvo: boolean): HTMLElement {
  const agua = document.createElement("div");
  agua.className = "agua";
  agua.setAttribute("aria-hidden", "true");
  const nivel = document.createElement("div");
  nivel.className = "nivel";
  const corpo = document.createElement("div");
  corpo.className = "corpo";
  nivel.append(corpo, criarOnda("o2", 2), criarOnda("o1", 0));
  for (let i = 1; i <= 5; i++) {
    const bolha = document.createElement("span");
    bolha.className = `bolha b${i}`;
    nivel.appendChild(bolha);
  }
  const ok = document.createElement("div");
  ok.className = "ok";
  const marca = document.createElement("i");
  marca.textContent = jaSalvo ? "♥" : "✓";
  const texto = document.createElement("span");
  texto.textContent = jaSalvo ? "Já está nos Salvos" : "Salvo na sua lista";
  ok.append(marca, texto);
  agua.append(nivel, ok);
  return agua;
}

function soltar(): void {
  const s = atual;
  if (!s) return;
  atual = null;
  clearTimeout(s.timer);
  cancelAnimationFrame(s.raf);
  s.card.classList.remove("segurando");
  if (s.cheia || !s.agua) return;
  // Soltou antes de encher: a água escoa em ~220 ms e some.
  const agua = s.agua;
  const n0 = Number(agua.style.getPropertyValue("--n")) || 0;
  const inicio = performance.now();
  const descer = (t: number): void => {
    const n = escoar(n0, t - inicio);
    agua.style.setProperty("--n", n.toFixed(3));
    if (n > 0) requestAnimationFrame(descer);
    else agua.remove();
  };
  requestAnimationFrame(descer);
}

function encheu(s: Segurando, agua: HTMLElement, jaSalvo: boolean): void {
  s.cheia = true;
  engolirAte = Number.POSITIVE_INFINITY; // vale até soltar; aí ganha um prazo curto
  engolirCard = s.card;
  navigator.vibrate?.(18);
  agua.classList.add("cheia");
  if (!jaSalvo) alternarFavorito(s.slug, s.card);
  setTimeout(() => {
    agua.classList.add("sai");
    setTimeout(() => {
      agua.remove();
      if (atual?.card !== s.card) s.card.classList.remove("segurando"); // não mexe se o card já está sendo segurado de novo
    }, 360);
  }, 900);
}

function comecar(s: Segurando): void {
  const jaSalvo = lerFavoritos().has(s.slug);
  const agua = criarAgua(jaSalvo);
  s.card.classList.add("segurando");
  s.card.appendChild(agua);
  s.agua = agua;
  s.inicio = performance.now();
  marcarDicaVista();
  const subir = (t: number): void => {
    if (atual !== s) return;
    const n = nivelAgua(t - s.inicio, SEGURAR_DURACAO_MS);
    agua.style.setProperty("--n", n.toFixed(3));
    if (n < 1) {
      s.raf = requestAnimationFrame(subir);
      return;
    }
    encheu(s, agua, jaSalvo);
  };
  s.raf = requestAnimationFrame(subir);
}

function aoApertar(e: PointerEvent): void {
  engolirAte = 0; // um toque novo nunca é engolido
  engolirCard = null;
  if (e.button !== 0 || !e.isPrimary || !(e.target instanceof Element)) return;
  const card = e.target.closest<HTMLElement>(".card");
  if (!card || sobreControle(card, e)) return;
  const slug = card.querySelector<HTMLElement>("button[data-favorito]")?.dataset["favorito"];
  if (!slug) return;
  soltar();
  const s: Segurando = { card, slug, x: e.clientX, y: e.clientY, timer: undefined, agua: null, inicio: 0, raf: 0, cheia: false };
  s.timer = setTimeout(() => {
    if (atual === s) comecar(s);
  }, SEGURAR_ESPERA_MS);
  atual = s;
}

function aoMover(e: PointerEvent): void {
  const s = atual;
  if (s && !s.cheia && Math.hypot(e.clientX - s.x, e.clientY - s.y) > SEGURAR_TOLERANCIA_PX) soltar();
}

function aoSoltar(e: PointerEvent): void {
  const cheia = atual?.cheia === true;
  soltar();
  if (e.type === "pointercancel") engolirAte = 0;
  else if (cheia) engolirAte = performance.now() + 400;
}

/** O "clique" que vem ao soltar depois de encher não abre a oferta. Vale uma vez, e só no card que encheu. */
function aoClicar(e: MouseEvent): void {
  if (engolirAte === 0) return;
  const vale = performance.now() <= engolirAte && e.target instanceof Node && engolirCard?.contains(e.target) === true;
  engolirAte = 0;
  engolirCard = null;
  if (!vale) return;
  e.preventDefault();
  e.stopPropagation();
}

function marcarDicaVista(): void {
  try {
    localStorage.setItem(CHAVE_DICA, "1");
  } catch {
    // armazenamento bloqueado: a dica pode voltar na próxima visita
  }
  dicaVista = true;
}
function agendarDica(): void {
  if (!document.querySelector(".card button[data-favorito]")) return;
  try {
    if (localStorage.getItem(CHAVE_DICA) === "1") return;
  } catch {
    // sem leitura: mostra a dica mesmo assim
  }
  setTimeout(() => {
    if (dicaVista || atual || document.querySelector(".aviso-flutuante.aberto")) return; // não troca um aviso aberto (perderia o Desfazer)
    mostrarAviso("Dica: segure um card para salvar na sua lista");
    marcarDicaVista();
  }, DICA_ESPERA_MS);
}

function iniciar(): void {
  document.addEventListener("pointerdown", aoApertar);
  document.addEventListener("pointermove", aoMover, { passive: true });
  document.addEventListener("pointerup", aoSoltar);
  document.addEventListener("pointercancel", aoSoltar);
  document.addEventListener("click", aoClicar, true);
  // O menu de toque longo do sistema só é cancelado dentro do card.
  document.addEventListener("contextmenu", (e) => {
    if (e.target instanceof Element && e.target.closest(".card")) e.preventDefault();
  });
  agendarDica();
}

iniciar();
