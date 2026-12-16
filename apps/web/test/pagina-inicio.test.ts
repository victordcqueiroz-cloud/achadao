import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import type { OfertaPublica } from "@achadao/dados";
import ListaOfertas from "../src/componentes/ListaOfertas.astro";
import { GET } from "../src/pages/lista-inicio.json";
import { ordemPadrao } from "../src/lib/filtrar";
import { itemLista } from "../src/lib/item-busca";
import { atributosDoLi, dadosDoItem, lerItensLista, POR_PAGINA } from "../src/lib/pagina-inicio";
import { snapshot } from "../src/dados";

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
});

const base = snapshot.ofertas[0]!;
const muitas = (n: number): OfertaPublica[] =>
  Array.from({ length: n }, (_, i) => ({ ...base, slug: `o-${i}`, selo: { ...base.selo, descontoReal: n - i } }));

describe("atributosDoLi", () => {
  it("frete desconhecido fica sem atributo e desconto nulo vira vazio", () => {
    const a = atributosDoLi({ slug: "x", preco: 10, frete: null, disponivel: true, loja: "shopee", selo: "normal", oficial: false, descontoReal: null, ultimaConferencia: "2026-12-16" });
    expect(a).not.toHaveProperty("data-frete");
    expect(a["data-desconto-real"]).toBe("");
    expect(a["data-oferta"]).toBe("x");
  });

  it("o <li> montado no navegador tem os mesmos atributos do servidor", async () => {
    const o = snapshot.ofertas[1]!;
    const html = await c.renderToString(ListaOfertas, { props: { ofertas: [o], filtros: false } });
    for (const [k, v] of Object.entries(atributosDoLi(dadosDoItem(itemLista(o))))) expect(html).toContain(`${k}="${v}"`);
  });
});

describe("lerItensLista", () => {
  it("aceita os itens do JSON e descarta lixo", () => {
    const bom = itemLista(base);
    expect(lerItensLista([bom, { slug: "" }, null, 3])).toEqual([bom]);
    expect(lerItensLista({})).toEqual([]);
  });
});

describe("lista dividida da página inicial", () => {
  it("manda só a primeira página no HTML, com o botão e o caminho para o resto", async () => {
    const ofertas = muitas(POR_PAGINA + 5);
    const html = await c.renderToString(ListaOfertas, { props: { ofertas, porPagina: POR_PAGINA, resto: "/lista-inicio.json" } });
    expect(html.match(/data-oferta="/g)).toHaveLength(POR_PAGINA);
    expect(html).toContain(`data-total="${POR_PAGINA + 5}"`);
    expect(html).toContain('data-resto="/lista-inicio.json"');
    expect(html).toContain("data-ver-mais");
    expect(html).toContain('href="/categorias"');
    // o filtro conta a lista inteira
    expect(html).toContain(`${POR_PAGINA + 5} ofertas`);
  });

  it("lista curta vem inteira, sem botão", async () => {
    const html = await c.renderToString(ListaOfertas, { props: { ofertas: muitas(3), porPagina: POR_PAGINA, resto: "/lista-inicio.json" } });
    expect(html.match(/data-oferta="/g)).toHaveLength(3);
    expect(html).not.toContain("data-ver-mais");
    expect(html).not.toContain("data-resto");
  });

  it("o JSON traz o que ficou de fora, na mesma ordem da lista", async () => {
    const dados = lerItensLista(await (GET({} as never) as Response).json());
    const esperado = ordemPadrao(snapshot.ofertas).slice(POR_PAGINA).map((o) => o.slug);
    expect(dados.map((d) => d.slug)).toEqual(esperado);
  });
});
