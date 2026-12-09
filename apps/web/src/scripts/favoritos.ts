import { soltarConfete, movimentoPermitido } from "./animacoes";
import { mostrarAviso } from "./aviso";

const CHAVE = "achadao:favoritos";
export const EVENTO = "achadao:favoritos";

/** Quando o armazenamento está bloqueado (Safari privado), o favorito vale até recarregar a página. */
let memoria: Set<string> | null = null;

export function lerFavoritos(): Set<string> {
  if (memoria) return new Set(memoria);
  try {
    const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return new Set(Array.isArray(bruto) ? bruto.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function salvar(favoritos: Set<string>): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...favoritos]));
    memoria = null;
  } catch {
    memoria = new Set(favoritos);
  }
}

/** Grava o estado e atualiza todos os botões da oferta (ela pode aparecer em mais de um lugar da página). */
function definir(slug: string, salvo: boolean): void {
  const favoritos = lerFavoritos();
  if (salvo) favoritos.add(slug);
  else favoritos.delete(slug);
  salvar(favoritos);
  for (const botao of document.querySelectorAll<HTMLButtonElement>(`button[data-favorito="${CSS.escape(slug)}"]`))
    botao.setAttribute("aria-pressed", String(salvo));
  document.dispatchEvent(new CustomEvent(EVENTO));
}

/**
 * Único lugar que liga e desliga um favorito: devolve o novo estado, atualiza os botões, avisa os outros scripts,
 * solta o confete (no coração do card, ou em `origem` se ela for o botão) e mostra o aviso com "Desfazer".
 */
export function alternarFavorito(slug: string, origem?: HTMLElement): boolean {
  const salvo = !lerFavoritos().has(slug);
  definir(slug, salvo);
  const coracao = origem?.matches("button[data-favorito]") ? origem : origem?.querySelector<HTMLElement>("button[data-favorito]");
  if (salvo && coracao) {
    soltarConfete(coracao);
    // O coração bate (scale 1.6 → 1); a classe sai no fim da animação para poder repetir.
    if (movimentoPermitido()) {
      coracao.classList.remove("bateu");
      void coracao.offsetWidth;
      coracao.classList.add("bateu");
    }
  }
  mostrarAviso(salvo ? "Salvo em Salvos" : "Removido dos Salvos", () => definir(slug, !salvo));
  return salvo;
}

const ligados = new WeakSet<HTMLButtonElement>();

/** Liga os corações de `raiz` (a Tarefa 4 chama isto em cards montados pelo JavaScript). Pode ser chamada de novo sem duplicar. */
export function ligarFavoritos(raiz: ParentNode = document): void {
  const favoritos = lerFavoritos();
  for (const b of raiz.querySelectorAll<HTMLButtonElement>("button[data-favorito]")) {
    if (ligados.has(b)) continue;
    ligados.add(b);
    b.hidden = false;
    b.setAttribute("aria-pressed", String(favoritos.has(b.dataset["favorito"] ?? "")));
    b.addEventListener("animationend", (e) => {
      if (e.animationName.includes("bater")) b.classList.remove("bateu");
    });
    b.addEventListener("click", () => {
      alternarFavorito(b.dataset["favorito"] ?? "", b);
    });
  }
}

ligarFavoritos();
