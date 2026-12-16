import type { ItemBusca } from "./busca";

/** Quantas ofertas a lista da página inicial mostra de cada vez ("Ver mais" traz outras tantas). */
export const POR_PAGINA = 60;

/** Endereço do JSON com as ofertas que ficaram fora da primeira página, já na ordem da lista. */
export const CAMINHO_RESTO = "/lista-inicio.json";

/** O card leve (da busca) mais o que os filtros leem dos atributos do <li>. */
export type ItemLista = ItemBusca & {
  lojaSlug: string;
  selo: string;
  oficial: boolean;
  descontoReal: number | null;
  ultimaConferencia: string;
};

/** O que vira data-* no <li> de uma oferta. Servidor e navegador usam a mesma função, então os filtros leem igual. */
export type DadosDoLi = {
  slug: string;
  preco: number;
  frete: number | null;
  disponivel: boolean;
  loja: string;
  selo: string;
  oficial: boolean;
  descontoReal: number | null;
  ultimaConferencia: string;
};

export function atributosDoLi(d: DadosDoLi): Record<string, string> {
  return {
    "data-oferta": d.slug,
    "data-preco": String(d.preco),
    // frete desconhecido fica sem atributo
    ...(d.frete === null ? {} : { "data-frete": String(d.frete) }),
    "data-disponivel": String(d.disponivel),
    "data-loja": d.loja,
    "data-selo": d.selo,
    "data-oficial": String(d.oficial),
    "data-desconto-real": d.descontoReal === null ? "" : String(d.descontoReal),
    "data-ultima-conferencia": d.ultimaConferencia,
  };
}

export const dadosDoItem = (i: ItemLista): DadosDoLi => ({
  slug: i.slug,
  preco: i.preco,
  frete: i.frete,
  disponivel: i.disponivel,
  loja: i.lojaSlug,
  selo: i.selo,
  oficial: i.oficial,
  descontoReal: i.descontoReal,
  ultimaConferencia: i.ultimaConferencia,
});

const texto = (v: unknown): v is string => typeof v === "string";
const numero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Confere o JSON baixado: itens sem o básico ficam de fora em vez de quebrar a lista. */
export function lerItensLista(json: unknown): ItemLista[] {
  if (!Array.isArray(json)) return [];
  return json.filter((x): x is ItemLista => {
    if (typeof x !== "object" || x === null) return false;
    const i = x as Record<string, unknown>;
    return (
      texto(i["slug"]) && i["slug"] !== "" && texto(i["titulo"]) && numero(i["preco"]) && texto(i["lojaSlug"]) && texto(i["loja"]) &&
      texto(i["selo"]) && typeof i["disponivel"] === "boolean" && typeof i["oficial"] === "boolean" &&
      (i["frete"] === null || numero(i["frete"])) && (i["descontoReal"] === null || numero(i["descontoReal"])) &&
      texto(i["ultimaConferencia"]) && texto(i["categoriaSlug"]) && texto(i["categoria"]) &&
      (i["imagem"] === null || texto(i["imagem"])) && texto(i["seloCurto"]) && texto(i["seloTexto"]) && texto(i["seloVariante"]) &&
      (i["precoDe"] === null || numero(i["precoDe"]))
    );
  });
}
