import type { OfertaPublica } from "@achadao/dados";
import { nomeLoja } from "@achadao/core";
import type { ItemBusca } from "./busca";
import type { ItemLista } from "./pagina-inicio";
import { seloCurto } from "./selo-curto";

/** O item do índice de busca (/busca.json): só o que o card leve precisa. */
export function itemBusca(o: OfertaPublica): ItemBusca {
  const selo = seloCurto(o.selo, o.precoDe);
  return {
    slug: o.slug,
    titulo: o.titulo,
    categoria: o.categoria,
    categoriaSlug: o.categoriaSlug,
    // nome de exibição: a busca acha "mercado livre" e nunca mostra o id cru da loja
    loja: nomeLoja(o.loja),
    preco: o.preco,
    imagem: o.imagem,
    frete: o.frete,
    disponivel: o.disponivel,
    seloCurto: selo.curto,
    seloTexto: selo.texto,
    precoDe: selo.deInflado ? o.precoDe : null,
    seloVariante: selo.variante,
  };
}

/** O item do resto da lista da página inicial: o card leve e os dados dos filtros. */
export function itemLista(o: OfertaPublica): ItemLista {
  return {
    ...itemBusca(o),
    lojaSlug: o.loja,
    selo: o.selo.selo,
    oficial: o.vendedorOficial,
    descontoReal: o.selo.descontoReal,
    ultimaConferencia: o.ultimaConferencia,
  };
}
