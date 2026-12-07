import type { APIRoute } from "astro";
import { nomeLoja } from "@achadao/core";
import type { ItemBusca } from "../lib/busca";
import { snapshot } from "../dados";

export const GET: APIRoute = () => {
  const indice: ItemBusca[] = snapshot.ofertas.map((o) => ({
    slug: o.slug,
    titulo: o.titulo,
    categoria: o.categoria,
    // nome de exibição: a busca acha "mercado livre" e nunca mostra o id cru da loja
    loja: nomeLoja(o.loja),
    preco: o.preco,
  }));
  return new Response(JSON.stringify(indice), { headers: { "content-type": "application/json; charset=utf-8" } });
};
