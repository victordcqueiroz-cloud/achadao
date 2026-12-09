import type { APIRoute } from "astro";
import { nomeLoja } from "@achadao/core";
import type { ItemBusca } from "../lib/busca";
import { seloCurto } from "../lib/selo-curto";
import { snapshot } from "../dados";

export const GET: APIRoute = () => {
  const indice: ItemBusca[] = snapshot.ofertas.map((o) => {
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
  });
  return new Response(JSON.stringify(indice), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
};
