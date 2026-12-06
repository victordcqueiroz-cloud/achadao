import type { APIRoute } from "astro";
import type { ItemBusca } from "../lib/busca";
import { snapshot } from "../dados";

export const GET: APIRoute = () => {
  const indice: ItemBusca[] = snapshot.ofertas.map((o) => ({
    slug: o.slug,
    titulo: o.titulo,
    categoria: o.categoria,
    loja: o.loja,
    preco: o.preco,
  }));
  return new Response(JSON.stringify(indice), { headers: { "content-type": "application/json; charset=utf-8" } });
};
