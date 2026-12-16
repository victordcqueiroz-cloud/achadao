import type { APIRoute } from "astro";
import { ordemPadrao } from "../lib/filtrar";
import { itemLista } from "../lib/item-busca";
import { POR_PAGINA } from "../lib/pagina-inicio";
import { snapshot } from "../dados";

/** O que a página inicial não manda no HTML: as ofertas depois da primeira página, na mesma ordem da lista. */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(ordemPadrao(snapshot.ofertas).slice(POR_PAGINA).map(itemLista)), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
