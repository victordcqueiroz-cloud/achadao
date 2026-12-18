/**
 * Texto curto no topo de cada página de categoria: diz o que tem ali (ajuda quem chega pelo Google
 * e o próprio Google) e repete como o Achadão confere o preço. Escrito à mão, nunca copiado da loja.
 */
const TEXTOS: Readonly<Record<string, string>> = {
  games: "Headsets, mouses, teclados, controles, cadeiras e monitores para quem joga, além de cabos e acessórios para o setup.",
  beleza: "Secadores, chapinhas, barbeadores, perfumes e kits de cuidados com a pele.",
  casa: "Air fryers, aspiradores robô, panelas, organizadores e iluminação para deixar a casa mais prática.",
  celular: "Smartphones, carregadores turbo, smartwatches, capinhas e power banks.",
  cozinha: "Cafeteiras, liquidificadores, garrafas térmicas, panelas elétricas de arroz e jogos de facas.",
  eletronicos: "Smart TVs, caixas de som, fones bluetooth, soundbars e projetores portáteis.",
  escritorio: "Cadeiras ergonômicas, mesas, suportes para notebook e monitor e luminárias para trabalhar ou estudar em casa.",
  esporte: "Halteres, tapetes de yoga, bicicletas, garrafas de academia e cordas de pular para treinar em casa ou na rua.",
  informatica: "Notebooks, SSDs, roteadores Wi-Fi 6, webcams e HDs externos.",
  livros: "Livros mais vendidos, ficção, programação e desenvolvimento pessoal.",
  moda: "Tênis, mochilas, relógios, camisetas oversized e óculos de sol.",
};

const COMO_CONFERE = "Cada oferta mostra o preço de hoje ao lado do histórico de 60 dias, para você ver se o desconto é de verdade.";

export type TextoCategoria = { intro: string; descricao: string };

export function textoCategoria(slug: string, nome: string): TextoCategoria {
  const proprio = Object.hasOwn(TEXTOS, slug) ? TEXTOS[slug] : undefined;
  if (proprio === undefined) {
    return { intro: COMO_CONFERE, descricao: `Ofertas de ${nome} com histórico de preço e selo de desconto real.` };
  }
  return { intro: `${proprio} ${COMO_CONFERE}`, descricao: `Ofertas de ${nome}: ${proprio} Com histórico de preço de 60 dias.` };
}
