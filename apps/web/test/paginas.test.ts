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
    expect(html).toContain(`SSD 1 TB: ${formatarPreco(349)}, 12% abaixo do preço típico`);
    expect(html.match(/href="\/oferta\/a"/g)).toHaveLength(2);
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/tabindex="-1"/g)).toHaveLength(1);
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("Pausar faixa");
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
    expect(Object.keys(dados[0]!).sort()).toEqual(
      ["categoria", "categoriaSlug", "disponivel", "frete", "imagem", "loja", "preco", "precoDe", "seloCurto", "seloTexto", "seloVariante", "slug", "titulo"].sort(),
    );
    expect(dados[0]!["seloCurto"]).toEqual(expect.any(String));
    expect(dados[0]!["seloTexto"]).toEqual(expect.any(String));
    // "A loja anuncia de" só existe para maquiado por "de" inflado: nos demais, precoDe é null
    for (const d of dados) {
      const o = snapshot.ofertas.find((x) => x.slug === d["slug"])!;
      const inflado = o.selo.selo === "maquiado" && o.selo.motivo === "de_inflado" && o.precoDe !== null;
      expect(d["precoDe"]).toBe(inflado ? o.precoDe : null);
    }
    expect(["bom", "neutro", "maquiado", "formacao"]).toContain(dados[0]!["seloVariante"]);
    // nome de exibição da loja, nunca o id cru
    expect(new Set(dados.map((d) => d["loja"]))).toEqual(new Set(["Loja de exemplo"]));
  });
});

import ListaOfertas from "../src/componentes/ListaOfertas.astro";

describe("ListaOfertas", () => {
  it("renderiza esgotadas no fim, mesmo vindo primeiro no snapshot", async () => {
    const base = snapshot.ofertas[0]!;
    const esgotada = { ...base, slug: "esgotada-1", disponivel: false, selo: { ...base.selo, descontoReal: 99 } };
    const ok = { ...base, slug: "ok-1", disponivel: true, selo: { ...base.selo, descontoReal: 1 } };
    const html = await c.renderToString(ListaOfertas, { props: { ofertas: [esgotada, ok] } });
    expect(html.indexOf('data-oferta="ok-1"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-oferta="ok-1"')).toBeLessThan(html.indexOf('data-oferta="esgotada-1"'));
  });
});

describe("vitrines da home", () => {
  it("a faixa de quedas não traz ofertas maquiadas", async () => {
    const maquiada = snapshot.ofertas.find((o) => o.selo.selo === "maquiado")!;
    expect(maquiada).toBeDefined();
    const html = await c.renderToString(Inicio);
    const faixa = html.slice(html.indexOf("data-faixa"), html.indexOf("</section>", html.indexOf("data-faixa")));
    expect(faixa).not.toContain(maquiada.slug);
  });
});
