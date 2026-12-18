/**
 * Produtos que as buscas trazem mas não são "achados" para quem visita: peças de reposição,
 * adesivos personalizados, apostilas e afins. Ficam fora na coleta e também no snapshot
 * (o que já está no banco some do site no próximo build).
 */
const PADROES_FORA_DO_PERFIL: readonly RegExp[] = [
  /\breposicao\b/,
  /\bacoplamento\b/,
  /\bknob\b/,
  /\bpuxador\b/,
  /\bcabo de forca\b/,
  /\bcamaras? de ar\b/,
  /\badesivos?\b/,
  /\bapostilas?\b/,
  /\btubetes?\b/,
  // "Botão Air Fryer…", "2 Botões Liga Desliga…": peça avulsa (um controle "com botões" não começa assim).
  /^(\d+\s+)?botao\b|^(\d+\s+)?botoes\b/,
];

/** Minúsculas, sem acento e com espaços simples, para comparar títulos de loja. */
export function normalizarParaPerfil(titulo: string): string {
  return titulo
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** true quando o título é de um produto que não entra no Achadão. */
export function foraDoPerfil(titulo: string): boolean {
  const t = normalizarParaPerfil(titulo);
  return PADROES_FORA_DO_PERFIL.some((p) => p.test(t));
}
