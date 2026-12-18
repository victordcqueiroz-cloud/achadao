import { foraDoPerfil, imagemPermitida, linkPermitido, slugificar, type ResultadoSelo, type Selo } from "@achadao/core";
import type { RepositorioOfertas } from "./repositorio";

const DIA_MS = 24 * 60 * 60 * 1000;
const DIAS_HISTORICO = 60;
const OBSOLETA_MS = 3 * DIA_MS;
const MAX_QUEDAS = 12;
const QUEDA_MINIMA = 5;
const SELOS_DE_QUEDA: ReadonlySet<Selo> = new Set<Selo>(["menor_preco", "normal"]);
const SLUG_VALIDO = /^[a-z0-9-]{1,100}$/;
/** Cada categoria vira uma página: acima disso, as menores são agrupadas em "Outros". */
export const MAX_CATEGORIAS = 50;
const OUTROS = "Outros";

export type OfertaPublica = {
  slug: string;
  titulo: string;
  categoria: string;
  categoriaSlug: string;
  loja: string;
  preco: number;
  precoDe: number | null;
  frete: number | null;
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

export type OpcoesSnapshot = {
  /** Onde registrar o que foi descartado (padrão: console.warn). Nunca recebe links, imagens nem respostas das lojas. */
  avisar?: (mensagem: string) => void;
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export async function exportarSnapshot(
  repo: RepositorioOfertas,
  agora: Date,
  opcoes: OpcoesSnapshot = {},
): Promise<Snapshot> {
  const avisar = opcoes.avisar ?? ((m: string) => console.warn(m));
  const corte = agora.getTime() - DIAS_HISTORICO * DIA_MS;
  const todasBrutas = await repo.listarPublicas();

  // Oferta não conferida há mais de 72 h (contadas a partir da conferência mais recente que existe, não do
  // relógio: se a coleta parar, o site não esvazia sozinho) pode ter mudado de preço ou saído do ar.
  // Piso: se o filtro tirasse tudo ou mais da metade, algo está errado na coleta, não nas ofertas: mantém
  // tudo e avisa alto.
  let frescas = todasBrutas;
  if (todasBrutas.length > 0) {
    const maisRecente = Math.max(...todasBrutas.map((o) => o.ultimaConferencia.getTime()));
    const conferidas = todasBrutas.filter((o) => o.ultimaConferencia.getTime() >= maisRecente - OBSOLETA_MS);
    const tiradas = todasBrutas.length - conferidas.length;
    if (tiradas * 2 > todasBrutas.length) {
      avisar(
        `ATENÇÃO: Snapshot: ${plural(tiradas, "oferta passaria", "ofertas passariam")} de ${todasBrutas.length} como obsoleta (mais de 72 h sem conferência); ` +
          "mantendo todas. Verifique a coleta.",
      );
    } else {
      frescas = conferidas;
      if (tiradas > 0) avisar(`Snapshot: ${plural(tiradas, "oferta deixada", "ofertas deixadas")} de fora por não ser conferida há mais de 72 h.`);
    }
  }

  // Nunca misturar demonstração com ofertas reais: havendo oferta real (entre as frescas), as de exemplo ficam de fora.
  const haReal = frescas.some((o) => o.loja !== "exemplo");
  const exemplosFora = haReal ? frescas.filter((o) => o.loja === "exemplo").length : 0;
  if (exemplosFora > 0) avisar(`Snapshot: ${plural(exemplosFora, "oferta de exemplo deixada", "ofertas de exemplo deixadas")} de fora (há ofertas reais).`);
  const todas = haReal ? frescas.filter((o) => o.loja !== "exemplo") : frescas;

  // O banco não é confiável por si: o que não passaria na coleta não vai para o site.
  let linkInvalido = 0;
  let slugInvalido = 0;
  let imagemInvalida = 0;
  let foraPerfil = 0;
  const salvas = todas.flatMap((o) => {
    if (foraDoPerfil(o.titulo)) {
      foraPerfil++;
      return [];
    }
    if (!linkPermitido(o.loja, o.link)) {
      linkInvalido++;
      return [];
    }
    if (typeof o.slug !== "string" || !SLUG_VALIDO.test(o.slug)) {
      slugInvalido++;
      return [];
    }
    if (o.imagem !== null && !imagemPermitida(o.loja, o.imagem)) {
      imagemInvalida++;
      return [{ ...o, imagem: null }];
    }
    return [o];
  });
  if (foraPerfil > 0) avisar(`Snapshot: ${plural(foraPerfil, "oferta deixada", "ofertas deixadas")} de fora por não combinar com o site (peça, adesivo ou apostila).`);
  if (linkInvalido > 0) avisar(`Snapshot: ${plural(linkInvalido, "oferta descartada", "ofertas descartadas")} por link inválido.`);
  if (slugInvalido > 0) avisar(`Snapshot: ${plural(slugInvalido, "oferta descartada", "ofertas descartadas")} por slug inválido.`);
  if (imagemInvalida > 0) avisar(`Snapshot: ${plural(imagemInvalida, "imagem inválida removida", "imagens inválidas removidas")} (oferta mantida sem foto).`);

  // O mesmo produto costuma vir de vários vendedores (ids diferentes, mesmo título). Cada oferta vira uma
  // página com o título como <title>: fica só a disponível de menor preço (empate: menor slug).
  const porTitulo = new Map<string, (typeof salvas)[number]>();
  let titulosRepetidos = 0;
  for (const o of salvas) {
    const chave = o.titulo.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
    const atual = porTitulo.get(chave);
    if (atual === undefined) {
      porTitulo.set(chave, o);
      continue;
    }
    titulosRepetidos++;
    const melhor =
      Number(o.disponivel) !== Number(atual.disponivel)
        ? o.disponivel
        : o.preco !== atual.preco
          ? o.preco < atual.preco
          : o.slug < atual.slug;
    if (melhor) porTitulo.set(chave, o);
  }
  if (titulosRepetidos > 0)
    avisar(`Snapshot: ${plural(titulosRepetidos, "oferta deixada", "ofertas deixadas")} de fora por repetir o mesmo título (fica a de menor preço).`);
  const unicas = new Set(porTitulo.values());

  const ofertas: OfertaPublica[] = salvas.filter((o) => unicas.has(o)).map((o) => ({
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

  agruparCategoriasPequenas(ofertas);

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

/** Mantém as MAX_CATEGORIAS - 1 categorias com mais ofertas; as demais passam a ser "Outros". */
function agruparCategoriasPequenas(ofertas: OfertaPublica[]): void {
  const totais = new Map<string, number>();
  for (const o of ofertas) totais.set(o.categoria, (totais.get(o.categoria) ?? 0) + 1);
  if (totais.size <= MAX_CATEGORIAS) return;
  const ficam = new Set(
    [...totais]
      .filter(([nome]) => nome !== OUTROS)
      .sort(([a, na], [b, nb]) => nb - na || a.localeCompare(b, "pt-BR"))
      .slice(0, MAX_CATEGORIAS - 1)
      .map(([nome]) => nome),
  );
  for (const o of ofertas)
    if (!ficam.has(o.categoria)) {
      o.categoria = OUTROS;
      o.categoriaSlug = slugificar(OUTROS);
    }
}
