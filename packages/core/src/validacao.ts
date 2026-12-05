import { DOMINIOS_PERMITIDOS } from "./dominios";
import type { Loja } from "./tipos";

export type OfertaColetada = {
  loja: Loja;
  idNaLoja: string;
  titulo: string;
  categoria: string;
  preco: number;
  precoDe: number | null;
  frete: number;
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

function limparTitulo(t: string): string {
  return t
    .replace(/[\t\n\r]/g, " ") // espaços em branco de controle viram espaço, não colam palavras
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TITULO_MAX)
    .trim();
}

function linkPermitido(loja: Loja, link: string): boolean {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  const dominios = DOMINIOS_PERMITIDOS[loja] ?? [];
  return dominios.some((d) => host === d || host.endsWith("." + d));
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
  if (!finito(o.frete) || o.frete < 0) return rejeitar("frete inválido");
  const titulo = limparTitulo(o.titulo);
  if (titulo === "") return rejeitar("título vazio");
  if (!linkPermitido(o.loja, o.link)) return rejeitar("link inválido ou fora dos domínios permitidos");
  return { ok: true, oferta: { ...o, titulo } };
}
