import { registrarVisto } from "../lib/vistos";

const CHAVE = "achadao:vistos";

export function lerVistos(): string[] {
  try {
    const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(bruto) ? bruto.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Guarda a oferta em "Vistos recentemente" (neste aparelho). Armazenamento bloqueado não quebra a página. */
export function marcarVisto(slug: string): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(registrarVisto(lerVistos(), slug)));
  } catch {
    // Safari privado: sem armazenamento, sem histórico de vistos.
  }
}

/** Esvazia a lista. Devolve false se o armazenamento recusou (a lista segue como estava). */
export function limparVistos(): boolean {
  try {
    localStorage.setItem(CHAVE, "[]");
    return true;
  } catch {
    return false;
  }
}
