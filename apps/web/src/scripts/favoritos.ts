import { movimentoPermitido, soltarConfete } from "./animacoes";

const CHAVE = "achadao:favoritos";
export const EVENTO = "achadao:favoritos";

export function lerFavoritos(): Set<string> {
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
  } catch {
    // Armazenamento bloqueado ou cheio: o favorito vale só até recarregar a página.
  }
}

function iniciar(): void {
  const botoes = document.querySelectorAll<HTMLButtonElement>("button[data-favorito]");
  if (botoes.length === 0) return;
  let favoritos = lerFavoritos();
  for (const b of botoes) {
    b.hidden = false;
    b.setAttribute("aria-pressed", String(favoritos.has(b.dataset["favorito"] ?? "")));
    b.addEventListener("animationend", (e) => {
      if (e.animationName.includes("bater")) b.classList.remove("bateu");
    });
    b.addEventListener("click", () => {
      const slug = b.dataset["favorito"] ?? "";
      favoritos = lerFavoritos();
      if (favoritos.has(slug)) favoritos.delete(slug);
      else favoritos.add(slug);
      salvar(favoritos);
      // A mesma oferta pode aparecer mais de uma vez (vitrine e lista): todos os botões dela mudam juntos.
      for (const igual of document.querySelectorAll<HTMLButtonElement>(`button[data-favorito="${CSS.escape(slug)}"]`))
        igual.setAttribute("aria-pressed", String(favoritos.has(slug)));
      if (favoritos.has(slug)) {
        soltarConfete(b);
        // O coração bate (scale 1.6 → 1); a classe sai no fim da animação para poder repetir.
        if (movimentoPermitido()) {
          b.classList.remove("bateu");
          void b.offsetWidth;
          b.classList.add("bateu");
        }
      }
      document.dispatchEvent(new CustomEvent(EVENTO));
    });
  }
}

iniciar();
