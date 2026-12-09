export type ItemBusca = {
  slug: string;
  titulo: string;
  categoria: string;
  categoriaSlug: string;
  loja: string;
  preco: number;
  imagem: string | null;
  frete: number | null;
  disponivel: boolean;
  /** Linha curta do selo (a mesma do card do servidor). */
  seloCurto: string;
  /** Frase completa do selo (leitor de tela e title), da mesma função do Selo.astro. */
  seloTexto: string;
  /** Preço "de" da loja, só quando o selo é maquiado por "de" inflado (o card mostra "A loja anuncia de"); senão null. */
  precoDe: number | null;
  /** Classe do selo: bom, neutro, maquiado ou formacao. */
  seloVariante: string;
};

export type CategoriaBusca = { nome: string; slug: string; total: number };

const MARCAS = /[̀-ͯ]/g;

const normalizar = (s: string) => s.normalize("NFD").replace(MARCAS, "").toLowerCase();

const palavrasDe = (termo: string) => normalizar(termo).split(/\s+/).filter(Boolean);

const combina = (i: ItemBusca, palavras: readonly string[]): boolean => {
  const alvo = normalizar(`${i.titulo} ${i.categoria} ${i.loja}`);
  return palavras.every((p) => alvo.includes(p));
};

/** Todas as palavras digitadas precisam aparecer no título, na categoria ou na loja (sem acento, sem maiúsculas). */
export function buscar(indice: readonly ItemBusca[], termo: string, limite = Infinity): ItemBusca[] {
  const palavras = palavrasDe(termo);
  if (palavras.length === 0) return [];
  return indice.filter((i) => combina(i, palavras)).slice(0, limite);
}

/**
 * Acha o termo digitado (sem acento e sem maiúsculas) no título e devolve os três pedaços do texto ORIGINAL,
 * para a tela pôr o do meio em <mark>. Devolve null quando não acha.
 */
export function marcarTrecho(titulo: string, termo: string): { antes: string; marcado: string; depois: string } | null {
  const alvo = normalizar(termo.trim());
  if (alvo === "") return null;
  // Normaliza letra por letra para saber qual posição do original gerou cada letra do texto normalizado.
  let normal = "";
  const origem: number[] = [];
  let pos = 0;
  for (const letra of titulo) {
    const parte = normalizar(letra);
    for (let k = 0; k < parte.length; k++) origem.push(pos);
    normal += parte;
    pos += letra.length;
  }
  const i = normal.indexOf(alvo);
  if (i < 0) return null;
  const ini = origem[i] ?? 0;
  const ultimo = origem[i + alvo.length - 1] ?? ini;
  // O fim é o começo da próxima letra do original (inclui acentos combinantes que vêm depois da última letra).
  let fim = i + alvo.length < origem.length ? (origem[i + alvo.length] ?? titulo.length) : titulo.length;
  if (fim <= ultimo) fim = titulo.length;
  return { antes: titulo.slice(0, ini), marcado: titulo.slice(ini, fim), depois: titulo.slice(fim) };
}

function contarPorCategoria(itens: readonly ItemBusca[]): CategoriaBusca[] {
  const mapa = new Map<string, CategoriaBusca>();
  for (const i of itens) {
    const c = mapa.get(i.categoriaSlug) ?? { nome: i.categoria, slug: i.categoriaSlug, total: 0 };
    c.total += 1;
    mapa.set(i.categoriaSlug, c);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Categorias que têm ofertas para o termo, da que mais tem para a que menos tem. */
export function sugerirCategorias(indice: readonly ItemBusca[], termo: string, max = 2): CategoriaBusca[] {
  return contarPorCategoria(buscar(indice, termo)).slice(0, max);
}

/** As `n` categorias com mais ofertas (desempate pelo nome). */
export function emAlta(indice: readonly ItemBusca[], n = 5): CategoriaBusca[] {
  return contarPorCategoria(indice).slice(0, n);
}
