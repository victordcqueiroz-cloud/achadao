import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import FaixaQuedas from "../src/componentes/FaixaQuedas.astro";
import Cupons from "../src/pages/cupons.astro";
import Inicio from "../src/pages/index.astro";
import { GET } from "../src/pages/busca.json";
import { formatarPreco } from "../src/lib/formato";
import { snapshot } from "../src/dados";

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
});

describe("FaixaQuedas", () => {
  const quedas = [
    { slug: "a", titulo: "SSD 1 TB", preco: 349, queda: 12 },
    { slug: "b", titulo: "Sem queda", preco: 10, queda: 0 },
  ];
  it("ignora queda 0, linka a oferta e duplica a lista só para o loop (aria-hidden, tabindex -1)", async () => {
    const html = await c.renderToString(FaixaQuedas, { props: { quedas } });
    expect(html).not.toContain("Sem queda");
    expect(html).toContain(`SSD 1 TB caiu 12%, agora ${formatarPreco(349)}`);
    expect(html.match(/href="\/oferta\/a"/g)).toHaveLength(2);
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/tabindex="-1"/g)).toHaveLength(1);
    expect(html).toContain('aria-pressed="false"');
  });
  it("some quando não há quedas", async () => {
    expect((await c.renderToString(FaixaQuedas, { props: { quedas: [quedas[1]!] } })).trim()).not.toContain("data-faixa");
    expect((await c.renderToString(FaixaQuedas, { props: { quedas: [] } })).trim()).not.toContain("data-faixa");
  });
});

describe("páginas", () => {
  it("cupons tem estado vazio útil", async () => {
    const html = await c.renderToString(Cupons);
    expect(html).toContain("Ainda não há cupons");
  });
  it("início lista ofertas do snapshot e não tem style inline", async () => {
    const html = await c.renderToString(Inicio);
    expect(html).toContain("data-lista");
    expect(html).toContain(`/oferta/${snapshot.ofertas[0]!.slug}`);
    expect(html).not.toMatch(/\sstyle=/);
  });
  it("busca.json traz só os campos do índice", async () => {
    const dados = (await (GET({} as never) as Response).json()) as Record<string, unknown>[];
    expect(dados).toHaveLength(snapshot.ofertas.length);
    expect(Object.keys(dados[0]!).sort()).toEqual(["categoria", "loja", "preco", "slug", "titulo"]);
  });
});
