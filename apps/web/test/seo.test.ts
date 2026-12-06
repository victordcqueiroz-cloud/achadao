import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import DadosEstruturados from "../src/componentes/DadosEstruturados.astro";
import Base from "../src/layouts/Base.astro";
import NaoEncontrada from "../src/pages/404.astro";
import { demonstracao, snapshot } from "../src/dados";
import { emDemonstracao } from "../src/lib/demonstracao";

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
});

describe("DadosEstruturados", () => {
  it("escapa '<' para um título com </script> não fechar o bloco", async () => {
    const oferta = { ...snapshot.ofertas[0]!, titulo: "</script><img src=x onerror=alert(1)>" };
    const html = await c.renderToString(DadosEstruturados, { props: { oferta } });
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain("\\u003c/script>");
    const json = JSON.parse(/>([^<]*)<\/script>/.exec(html)![1]!);
    expect(json.name).toBe(oferta.titulo);
  });
  it("usa InStock/OutOfStock conforme a disponibilidade", async () => {
    const base = snapshot.ofertas[0]!;
    const fora = await c.renderToString(DadosEstruturados, { props: { oferta: { ...base, disponivel: false } } });
    expect(fora).toContain("https://schema.org/OutOfStock");
  });
});

describe("meta", () => {
  it("fora da demonstração só a 404 recebe noindex; og:image só com imagem", async () => {
    expect(await c.renderToString(NaoEncontrada)).toContain('<meta name="robots" content="noindex">');
    const html = await c.renderToString(Base, { props: { titulo: "X", demonstracao: false }, request: new Request("https://achadao.pages.dev/x/") });
    expect(html).not.toContain("noindex");
    expect(html).not.toContain("og:image");
    expect(html).toContain('rel="canonical"');
    const com = await c.renderToString(Base, { props: { titulo: "X", imagem: "https://cdn.exemplo/a.jpg" } });
    expect(com).toContain('property="og:image" content="https://cdn.exemplo/a.jpg"');
  });
});

describe("modo demonstração", () => {
  it("liga quando há qualquer oferta da loja de exemplo", () => {
    const o = snapshot.ofertas[0]!;
    expect(emDemonstracao({ ofertas: [] })).toBe(false);
    expect(emDemonstracao({ ofertas: [{ ...o, loja: "shopee" }, { ...o, loja: "mercadolivre" }] })).toBe(false);
    expect(emDemonstracao({ ofertas: [{ ...o, loja: "shopee" }, { ...o, loja: "exemplo" }] })).toBe(true);
  });
  it("o snapshot de exemplo deixa o site em demonstração", () => {
    expect(demonstracao).toBe(true);
  });
});
