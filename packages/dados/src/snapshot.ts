import { slugificar, type ResultadoSelo, type Selo } from "@achadao/core";
import type { RepositorioOfertas } from "./repositorio";

const DIA_MS = 24 * 60 * 60 * 1000;
const DIAS_HISTORICO = 60;
const MAX_QUEDAS = 12;
const QUEDA_MINIMA = 5;
const SELOS_DE_QUEDA: ReadonlySet<Selo> = new Set<Selo>(["menor_preco", "normal"]);

export type OfertaPublica = {
  slug: string;
  titulo: string;
  categoria: string;
  categoriaSlug: string;
  loja: string;
  preco: number;
  precoDe: number | null;
  frete: number;
  imagem: string | null;
  link: string;
  disponivel: boolean;
  vendedorOficial: boolean;
  selo: ResultadoSelo;
  ultimaConferencia: string;
  historico: { em: string; preco: number }[];
};

export type Snapshot = {
  geradoEm: string;
  ofertas: OfertaPublica[];
  categorias: { slug: string; nome: string; total: number }[];
  quedas: { slug: string; titulo: string; preco: number; queda: number }[];
};

export async function exportarSnapshot(repo: RepositorioOfertas, agora: Date): Promise<Snapshot> {
  const corte = agora.getTime() - DIAS_HISTORICO * DIA_MS;
  const salvas = await repo.listarPublicas();

  const ofertas: OfertaPublica[] = salvas.map((o) => ({
    slug: o.slug,
    titulo: o.titulo,
    categoria: o.categoria,
    categoriaSlug: slugificar(o.categoria),
    loja: o.loja,
    preco: o.preco,
    precoDe: o.precoDe,
    frete: o.frete,
    imagem: o.imagem,
    link: o.link,
    disponivel: o.disponivel,
    vendedorOficial: o.vendedorOficial,
    selo: { ...o.selo },
    ultimaConferencia: o.ultimaConferencia.toISOString(),
    historico: o.historico
      .filter((p) => p.em.getTime() >= corte && p.em.getTime() <= agora.getTime())
      .sort((a, b) => a.em.getTime() - b.em.getTime())
      .map((p) => ({ em: p.em.toISOString(), preco: p.preco })),
  }));

  ofertas.sort(
    (a, b) =>
      (b.selo.descontoReal ?? -1) - (a.selo.descontoReal ?? -1) ||
      a.titulo.localeCompare(b.titulo, "pt-BR"),
  );

  const porCategoria = new Map<string, { slug: string; nome: string; total: number }>();
  for (const o of ofertas) {
    const c = porCategoria.get(o.categoria) ?? { slug: o.categoriaSlug, nome: o.categoria, total: 0 };
    c.total++;
    porCategoria.set(o.categoria, c);
  }
  const categorias = [...porCategoria.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  // Só quedas honestas: medidas contra o preço típico (mediana diária de 60 dias) e nunca de ofertas
  // com desconto maquiado ou histórico em formação.
  const quedas = ofertas
    .flatMap((o) => {
      const tipico = o.selo.precoTipico;
      if (!o.disponivel || !SELOS_DE_QUEDA.has(o.selo.selo) || tipico === null || tipico <= 0) return [];
      const queda = Math.round((1 - o.preco / tipico) * 100);
      return queda >= QUEDA_MINIMA ? [{ slug: o.slug, titulo: o.titulo, preco: o.preco, queda }] : [];
    })
    .sort((a, b) => b.queda - a.queda)
    .slice(0, MAX_QUEDAS);

  return { geradoEm: agora.toISOString(), ofertas, categorias, quedas };
}
