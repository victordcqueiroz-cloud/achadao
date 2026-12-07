export type ItemBusca = { slug: string; titulo: string; categoria: string; loja: string; preco: number };

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Todas as palavras digitadas precisam aparecer no título, na categoria ou na loja (sem acento, sem maiúsculas). */
export function buscar(indice: readonly ItemBusca[], termo: string, limite = 8): ItemBusca[] {
  const palavras = normalizar(termo).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return [];
  return indice
    .filter((i) => {
      const alvo = normalizar(`${i.titulo} ${i.categoria} ${i.loja}`);
      return palavras.every((p) => alvo.includes(p));
    })
    .slice(0, limite);
}
