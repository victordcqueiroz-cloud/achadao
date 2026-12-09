import { DOMINIOS_IMAGEM, DOMINIOS_PERMITIDOS, LOJAS_COM_HOST_EXATO } from "./dominios";
import type { Loja } from "./tipos";

export type OfertaColetada = {
  loja: Loja;
  idNaLoja: string;
  titulo: string;
  categoria: string;
  preco: number;
  precoDe: number | null;
  /** Frete em reais; 0 = grátis; null = a loja não informa (nunca tratar como grátis). */
  frete: number | null;
  imagem: string | null;
  link: string;
  disponivel: boolean;
  vendedorOficial: boolean;
};
export type Rejeicao = { idNaLoja: string; motivo: string };
export type ResultadoValidacao =
  | { ok: true; oferta: OfertaColetada }
  | { ok: false; rejeicao: Rejeicao };

const TITULO_MAX = 200;
const CATEGORIA_MAX = 60;
const ID_NA_LOJA_MAX = 100;
/** Tamanho máximo de link e de endereço de imagem. */
export const URL_MAX = 500;

function limparTexto(t: string, max: number): string {
  return t
    .replace(/[\t\n\r]/g, " ") // espaços em branco de controle viram espaço, não colam palavras
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Só https, até URL_MAX caracteres e host igual a um da lista (ou subdomínio dele). */
function urlNaLista(endereco: unknown, dominios: readonly string[], exato = false): boolean {
  if (typeof endereco !== "string" || endereco.length > URL_MAX) return false;
  let url: URL;
  try {
    url = new URL(endereco);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  return dominios.some((d) => host === d || (!exato && host.endsWith("." + d)));
}

// Object.hasOwn: a loja pode vir do banco ("__proto__" não pode virar Object.prototype).
const listaDa = (tabela: Record<Loja, string[]>, loja: Loja): string[] =>
  Object.hasOwn(tabela, loja) ? tabela[loja] : [];

/** Link de afiliado aceitável para a loja. Usado na coleta e de novo na exportação do snapshot. */
export function linkPermitido(loja: Loja, link: unknown): boolean {
  return urlNaLista(link, listaDa(DOMINIOS_PERMITIDOS, loja), LOJAS_COM_HOST_EXATO.has(loja));
}

/** Foto aceitável para a loja (CDN de imagem da própria loja). */
export function imagemPermitida(loja: Loja, imagem: unknown): boolean {
  return urlNaLista(imagem, listaDa(DOMINIOS_IMAGEM, loja));
}

const finito = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export function validarOferta(o: OfertaColetada): ResultadoValidacao {
  const rejeitar = (motivo: string): ResultadoValidacao => ({
    ok: false,
    rejeicao: { idNaLoja: o.idNaLoja, motivo },
  });
  if (!finito(o.preco) || o.preco <= 0) return rejeitar("preço inválido");
  if (o.precoDe !== null && (!finito(o.precoDe) || o.precoDe < 0))
    return rejeitar("preço de inválido");
  if (o.frete !== null && (!finito(o.frete) || o.frete < 0)) return rejeitar("frete inválido");
  if (typeof o.idNaLoja !== "string" || o.idNaLoja.length > ID_NA_LOJA_MAX)
    return rejeitar(`id na loja inválido (máximo ${ID_NA_LOJA_MAX} caracteres)`);
  const titulo = limparTexto(o.titulo, TITULO_MAX);
  if (titulo === "") return rejeitar("título vazio");
  if (!linkPermitido(o.loja, o.link))
    return rejeitar(`link inválido, fora dos domínios permitidos ou com mais de ${URL_MAX} caracteres`);
  const categoria = limparTexto(o.categoria, CATEGORIA_MAX);
  // Foto inválida não derruba a oferta: ela só fica sem foto.
  const imagem = o.imagem !== null && imagemPermitida(o.loja, o.imagem) ? o.imagem : null;
  return { ok: true, oferta: { ...o, titulo, categoria, imagem } };
}
