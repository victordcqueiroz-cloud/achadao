/** Traços do ícone de "sem foto" (compartilhado pelo SemFoto.astro e pelo card montado no navegador). Só formas estáticas. */
// Traços de 24x24, um por categoria do catálogo; as demais usam a etiqueta genérica.
const ICONES: Record<string, string[]> = {
  eletronicos: ["M4 6h16v10H4z", "M9 20h6M12 16v4"],
  games: ["M6 9h12a4 4 0 0 1 0 8l-2-2H8l-2 2a4 4 0 0 1 0-8Z", "M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"],
  casa: ["M4 11 12 4l8 7", "M6 10v10h12V10", "M10 20v-5h4v5"],
  celular: ["M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z", "M11 18h2"],
  informatica: ["M5 5h14v10H5z", "M3 19h18l-2-4H5z"],
  moda: ["M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z"],
  esporte: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7l3.5 2.5-1.3 4h-4.4l-1.3-4Z", "M12 3v4M20.5 9.5l-5 0M17 19l-2.8-5.5M7 19l2.8-5.5M3.5 9.5h5"],
  beleza: ["M9 3h6v4H9z", "M8 7h8l1 14H7z", "M10 12h4"],
};
const GENERICO = ["M3 12V4h8l10 10-8 8L3 12Z", "M7.5 8h.01"];

export const tracosDaCategoria = (categoriaSlug: string): string[] => ICONES[categoriaSlug] ?? GENERICO;
