import type { APIRoute } from "astro";
import { itemBusca } from "../lib/item-busca";
import { snapshot } from "../dados";

export const GET: APIRoute = () =>
  new Response(JSON.stringify(snapshot.ofertas.map(itemBusca)), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
