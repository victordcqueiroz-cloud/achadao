import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import type { OfertaPublica } from "@achadao/dados";
import CardOferta from "../src/componentes/CardOferta.astro";
import Selo from "../src/componentes/Selo.astro";
import Etiqueta from "../src/componentes/Etiqueta.astro";
import GraficoHistorico from "../src/componentes/GraficoHistorico.astro";
import Base from "../src/layouts/Base.astro";
import { formatarPreco } from "../src/lib/formato";

const base: OfertaPublica = {
  slug: "fone-teste-loja",
  titulo: "Fone Bluetooth",
  categoria: "Áudio",
  categoriaSlug: "audio",
  loja: "Loja Teste",
  preco: 119.9,
  precoDe: 189,
  frete: 0,
  imagem: "https://exemplo.test/f.jpg",
  link: "https://loja.test/produto?aff=1",
  disponivel: true,
  vendedorOficial: false,
  selo: { selo: "menor_preco", descontoReal: 25, precoTipico: 160 },
  ultimaConferencia: "2026-12-05T18:00:00.000Z",
  historico: [
    { em: "2026-10-10T12:00:00.000Z", preco: 189 },
    { em: "2026-11-10T12:00:00.000Z", preco: 160 },
    { em: "2026-12-05T12:00:00.000Z", preco: 119.9 },
  ],
};

let c: AstroContainer;
beforeAll(async () => {
  c = await AstroContainer.create();
});
const render = (comp: any, oferta: Partial<OfertaPublica> = {}) =>
  c.renderToString(comp, { props: { oferta: { ...base, ...oferta } } });

describe("CardOferta", () => {
  it("escapa título malicioso como texto", async () => {
    const html = await render(CardOferta, { titulo: "<img src=x onerror=alert(1)>" });
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
  it("mostra preço, selo, loja e frete, sem gráfico", async () => {
    const html = await render(CardOferta);
    expect(html).toContain("R$ 119,90");
    expect(html).toContain("Loja Teste");
    expect(html).toContain("Frete grátis");
    expect(html).toContain("Menor preço em 60 dias");
    expect(html).not.toContain("<svg viewBox=\"0 0 600");
    expect(html).toContain("/oferta/fone-teste-loja");
  });
  it("usa placeholder com a categoria quando não há imagem", async () => {
    const html = await render(CardOferta, { imagem: null });
    expect(html).not.toContain("<img");
    expect(html).toContain("Áudio");
  });
  it("oferta indisponível mostra Esgotado e não linka a loja", async () => {
    const html = await render(CardOferta, { disponivel: false });
    expect(html).toContain("Esgotado");
    expect(html).not.toContain("loja.test");
  });
});

describe("Selo", () => {
  const casos: OfertaPublica["selo"][] = [
    { selo: "formacao", descontoReal: null, precoTipico: null },
    { selo: "menor_preco", descontoReal: 25, precoTipico: 160 },
    { selo: "normal", descontoReal: 0, precoTipico: 120 },
    { selo: "maquiado", descontoReal: 4, precoTipico: 125 },
  ];
  for (const selo of casos) {
    it(`${selo.selo} tem texto e ícone`, async () => {
      const html = await render(Selo, { selo });
      const texto = html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").trim();
      expect(texto.length).toBeGreaterThan(5);
      expect(html).toContain("<svg");
    });
  }
  it("formação mostra Histórico em formação", async () => {
    expect(await render(Selo, { selo: casos[0]! })).toContain("Histórico em formação");
  });
  it("maquiado mostra o desconto real", async () => {
    const html = await render(Selo, { selo: casos[3]! });
    expect(html).toContain("4%");
  });
  const textoDe = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").replace(/[ \t\n]+/g, " ").trim();
  it("maquiado por preço 'de' inflado diz isso e mostra o 'de' da loja riscado, como alegação da loja", async () => {
    const html = await render(Selo, { precoDe: 189, selo: { selo: "maquiado", descontoReal: 4, precoTipico: 125, motivo: "de_inflado" } });
    expect(textoDe(html)).toContain("Preço “de” inflado: desconto real de 4%");
    expect(textoDe(html)).toContain(`A loja anuncia de ${formatarPreco(189)}`);
    expect(html).toMatch(new RegExp(`<s[^>]*>${formatarPreco(189).replace("$", "\\$")}</s>`));
    expect(textoDe(html)).not.toContain("não o anunciado");
  });
  it("maquiado por alta antes da queda diz isso e não fala de preço anunciado", async () => {
    const html = await render(Selo, { precoDe: null, selo: { selo: "maquiado", descontoReal: 4, precoTipico: 125, motivo: "alta_previa" } });
    expect(textoDe(html)).toContain("Preço subiu antes da queda: desconto real de 4%");
    expect(textoDe(html)).not.toMatch(/anunci/);
    expect(html).not.toMatch(/<s[ >]/);
  });
  it("maquiado sem desconto real diz que não há desconto real", async () => {
    const html = await render(Selo, { precoDe: null, selo: { selo: "maquiado", descontoReal: 0, precoTipico: 125, motivo: "alta_previa" } });
    expect(textoDe(html)).toContain("Preço subiu antes da queda: sem desconto real");
  });
});

describe("Etiqueta", () => {
  it("mostra preço e selo", async () => {
    const html = await render(Etiqueta);
    expect(html).toContain("R$ 119,90");
    expect(html).toContain("Menor preço em 60 dias");
  });
  it("esgotada não mostra selo de oferta, só o último preço registrado", async () => {
    const html = await render(Etiqueta, { disponivel: false });
    expect(html).toContain("Esgotado");
    expect(html).toContain(`Último preço registrado: ${formatarPreco(119.9)}`);
    expect(html).not.toContain("Menor preço em 60 dias");
    expect(html).not.toContain("selo-");
  });
});

describe("GraficoHistorico", () => {
  it("renderiza svg com role=img, aria-label e linha da mediana", async () => {
    const html = await render(GraficoHistorico);
    expect(html).toContain('role="img"');
    expect(html).toContain("Caiu de R$ 189,00 para R$ 119,90 nos últimos 60 dias");
    expect(html).toContain("stroke-dasharray");
    expect(html).toContain("Preço típico R$ 160,00");
  });
  it("sem pontos suficientes mostra texto", async () => {
    const html = await render(GraficoHistorico, { historico: [], selo: { selo: "formacao", descontoReal: null, precoTipico: null } });
    expect(html).not.toContain("<svg");
    expect(html).toContain("Histórico em formação");
  });
});

describe("Base", () => {
  it("tem skip link, lang, color-scheme, nav e aviso de afiliado", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" }, slots: { default: "<p>x</p>" } });
    expect(html).toContain('lang="pt-BR"');
    expect(html).toContain('name="color-scheme" content="light dark"');
    expect(html).toContain('href="#conteudo"');
    expect(html).toContain("Como funciona");
    expect(html).toContain("O Achadão ganha uma pequena comissão quando você compra pelos links. O preço para você é o mesmo.");
    expect(html).not.toMatch(/\sstyle=/);
  });
});

describe("página da oferta", () => {
  it("link de compra tem rel sponsored nofollow", async () => {
    const pagina = (await import("../src/pages/oferta/[slug].astro")).default;
    const html = await render(pagina);
    expect(html).toMatch(/href="https:\/\/loja\.test\/produto\?aff=1"[^>]*rel="sponsored nofollow"|rel="sponsored nofollow"[^>]*href="https:\/\/loja\.test/);
    expect(html).toContain("Preço conferido em 5 de dez., 14:00");
  });
  it("esgotada não tem link para a loja", async () => {
    const pagina = (await import("../src/pages/oferta/[slug].astro")).default;
    const html = await render(pagina, { disponivel: false });
    expect(html).toContain("Esgotado");
    expect(html).not.toContain("loja.test");
  });
});
