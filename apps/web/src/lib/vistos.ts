/** Põe `slug` no começo da lista de vistos recentemente: sem repetir (ver de novo leva para a frente) e com no máximo `max` itens. */
export function registrarVisto(lista: readonly string[], slug: string, max = 12): string[] {
  return [slug, ...lista.filter((s) => s !== slug)].slice(0, max);
}
