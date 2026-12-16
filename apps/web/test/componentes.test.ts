import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import type { OfertaPublica } from "@achadao/dados";
import CardOferta from "../src/componentes/CardOferta.astro";
import Selo from "../src/componentes/Selo.astro";
import Etiqueta from "../src/componentes/Etiqueta.astro";
import GraficoHistorico from "../src/componentes/GraficoHistorico.astro";
import Base from "../src/layouts/Base.astro";
import { formatarPreco } from "../src/lib/formato";
import { EXEMPLOS_BUSCA } from "../src/lib/animacao";

const base: OfertaPublica = {
  slug: "fone-teste-loja",
  titulo: "Fone Bluetooth",
  categoria: "Áudio",
  categoriaSlug: "audio",
  loja: "shopee",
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
const render = (comp: any, oferta: Partial<OfertaPublica> = {}, extras: Record<string, unknown> = {}) =>
  c.renderToString(comp, { props: { oferta: { ...base, ...oferta }, ...extras } });

describe("CardOferta", () => {
  it("escapa título malicioso como texto", async () => {
    const html = await render(CardOferta, { titulo: "<img src=x onerror=alert(1)>" });
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
  it("mostra preço, selo, loja e frete, sem gráfico", async () => {
    const html = await render(CardOferta);
    expect(html).toContain("R$ 119,90");
    expect(html).toContain("Shopee");
    expect(html).toContain("Frete grátis");
    expect(html).toContain("Menor preço em 60 dias");
    expect(html).not.toContain("<svg viewBox=\"0 0 600");
    expect(html).toContain("/oferta/fone-teste-loja");
  });
  it("frete desconhecido (null) não diz grátis e não ocupa linha no card (a página da oferta explica)", async () => {
    const html = await render(CardOferta, { frete: null });
    expect(html).not.toContain("Frete grátis");
    expect(html).not.toContain("Frete:");
    expect(html).toMatch(/>Shopee<\/p>/);
  });
  it.each([
    ["shopee", "Shopee"],
    ["mercadolivre", "Mercado Livre"],
    ["exemplo", "Loja de exemplo"],
  ])("mostra o nome de exibição da loja %s, nunca o id", async (loja, nome) => {
    const html = await render(CardOferta, { loja });
    expect(html).toMatch(new RegExp(`>${nome}( · Frete[^<]*)?</p>`));
    expect(html).not.toMatch(new RegExp(`>${loja}<`));
  });
  it("sem imagem: caixa compacta com ícone da categoria e o nome dela", async () => {
    const html = await render(CardOferta, { imagem: null, categoria: "Games", categoriaSlug: "games" });
    expect(html).not.toContain("<img");
    expect(html).toMatch(/class="sem-foto[^"]*"/);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>\s*<span[^>]*>Games<\/span>/);
  });
  it("sem imagem e categoria desconhecida: ícone genérico com o nome da categoria", async () => {
    const html = await render(CardOferta, { imagem: null });
    expect(html).toContain("Áudio");
    expect(html).toContain("M3 12V4h8l10 10-8 8L3 12Z");
  });
  it("com caiu: true mostra a pílula Caiu agora", async () => {
    const html = await render(CardOferta, {}, { caiu: true });
    expect(html).toMatch(/class="caiu[^"]*"[^>]*>\s*Caiu agora\s*</);
  });
  it("sem caiu não há pílula Caiu agora", async () => {
    const html = await render(CardOferta);
    expect(html).not.toContain('class="caiu');
    expect(html).not.toContain("Caiu agora");
  });
  it.each(["maquiado", "formacao"] as const)("nunca promove selo %s com Caiu agora", async (selo) => {
    const html = await render(CardOferta, { selo: { selo, descontoReal: 0, precoTipico: 160 } }, { caiu: true });
    expect(html).not.toContain("Caiu agora");
  });
  it("tem a pílula Ver oferta decorativa, escondida dos leitores de tela", async () => {
    const html = await render(CardOferta);
    expect(html).toMatch(/<span class="ver[^"]*"[^>]*aria-hidden="true"[^>]*>\s*Ver oferta/);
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
  it("formação mostra Novo no Achadão e explica o histórico em formação ao leitor de tela", async () => {
    const html = await render(Selo, { selo: casos[0]! });
    expect(html).toContain("Novo no Achadão");
    expect(html).toContain("histórico de preço ainda está em formação");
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

describe("Selo curto", () => {
  const visivel = (html: string) => /<span[^>]*aria-hidden="true"[^>]*class="selo-curto"[^>]*>([^<]*)<\/span>|<span[^>]*class="selo-curto"[^>]*aria-hidden="true"[^>]*>([^<]*)<\/span>/.exec(html);
  const curto = (html: string) => (visivel(html)?.[1] ?? visivel(html)?.[2] ?? "").trim();
  const leitor = (html: string) => /<span class="so-leitor"[^>]*>([^<]*)<\/span>/.exec(html)?.[1]?.trim() ?? "";
  const titulo = (html: string) => /<p[^>]*class="selo[^"]*"[^>]*title="([^"]*)"|<p[^>]*title="([^"]*)"[^>]*class="selo/.exec(html);

  it("menor preço: linha visível curta, frase completa para o leitor e no title", async () => {
    const html = await render(Selo, { selo: { selo: "menor_preco", descontoReal: 28, precoTipico: 160 } });
    expect(curto(html)).toBe("\u221228% \u00b7 menor em 60 dias");
    expect(leitor(html)).toBe("Menor preço em 60 dias, 28% abaixo do típico");
    const t = titulo(html);
    expect(t?.[1] ?? t?.[2]).toBe("Menor preço em 60 dias, 28% abaixo do típico");
  });
  it("menor preço sem desconto real não inventa percentual", async () => {
    const html = await render(Selo, { selo: { selo: "menor_preco", descontoReal: 0, precoTipico: 160 } });
    expect(curto(html)).toBe("Menor em 60 dias");
    expect(curto(html)).not.toMatch(/%/);
  });
  it("preço normal com desconto: \u221212% abaixo do típico", async () => {
    const html = await render(Selo, { selo: { selo: "normal", descontoReal: 12, precoTipico: 160 } });
    expect(curto(html)).toBe("\u221212% abaixo do típico");
    expect(leitor(html)).toBe("12% abaixo do preço típico");
  });
  it("a linha visível é escondida dos leitores de tela e a frase completa não é", async () => {
    const html = await render(Selo, { selo: { selo: "menor_preco", descontoReal: 28, precoTipico: 160 } });
    expect(visivel(html)).not.toBeNull();
    expect(html).toMatch(/<span class="so-leitor"[^>]*>[^<]+<\/span>/);
    expect(html).not.toMatch(/<span class="so-leitor"[^>]*aria-hidden/);
  });
  it("formação nunca mostra desconto nem menor preço", async () => {
    const html = await render(Selo, { selo: { selo: "formacao", descontoReal: null, precoTipico: null } });
    expect(curto(html)).toBe("Novo no Achadão");
  });
  it.each([
    ["de_inflado", 4, /inflado/i, /real/],
    ["alta_previa", 4, /subiu/i, /real/],
  ] as const)("maquiado (%s) continua dizendo que é maquiado e mostra o real", async (motivo, pct, rx1, rx2) => {
    const html = await render(Selo, { precoDe: 189, selo: { selo: "maquiado", descontoReal: pct, precoTipico: 125, motivo } });
    expect(curto(html)).toMatch(rx1);
    expect(curto(html)).toMatch(rx2);
    expect(curto(html)).toContain("4%");
    expect(curto(html)).not.toMatch(/menor/i);
  });
  it("maquiado sem desconto real diz que não há", async () => {
    const html = await render(Selo, { precoDe: null, selo: { selo: "maquiado", descontoReal: 0, precoTipico: 125, motivo: "alta_previa" } });
    expect(curto(html)).toMatch(/sem desconto real/);
  });
  it("o texto curto é menor que o completo", async () => {
    const html = await render(Selo, { selo: { selo: "menor_preco", descontoReal: 28, precoTipico: 160 } });
    expect(curto(html).length).toBeLessThan(leitor(html).length);
  });
});

describe("Etiqueta", () => {
  it("mostra preço e selo", async () => {
    const html = await render(Etiqueta);
    expect(html).toMatch(/<span class="so-leitor"[^>]*>R\$\u00a0119,90<\/span>/);
    expect(html).toContain("Menor preço em 60 dias");
  });
  it("o preço escondido da contagem repete o texto do leitor e guarda o valor", async () => {
    const html = await render(Etiqueta);
    const numero = html.match(/<span[^>]*class="numero"[^>]*>[^<]*<\/span>/)?.[0] ?? "";
    expect(numero).toContain('data-contar="119.9"');
    expect(numero).toContain('aria-hidden="true"');
    expect(numero).toContain(`>${formatarPreco(119.9)}<`);
  });
  it("esgotada não tem data-contar", async () => {
    const html = await render(Etiqueta, { disponivel: false });
    expect(html).not.toContain("data-contar");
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
    expect(html).toContain("típico R$ 160,00");
    expect(html).toContain("Preço por dia (R$) nos últimos 60 dias");
    expect(html).toContain("Típico R$ 160,00, menor preço é o de hoje, hoje R$ 119,90.");
    expect(html).not.toContain("menor:");
    expect(html).not.toMatch(/\sstyle=/);
    expect(html).toContain("data-dias=");
  });
  it("marca o menor preço do período na legenda e no aria-label", async () => {
    const html = await render(GraficoHistorico, {
      historico: [
        { em: "2026-10-10T15:00:00.000Z", preco: 189 },
        { em: "2026-11-09T15:00:00.000Z", preco: 84.03 },
        { em: "2026-12-05T15:00:00.000Z", preco: 119.9 },
      ],
    });
    expect(html).toContain("menor: R$ 84,03 em 9 nov");
    expect(html).toContain("menor R$ 84,03 em 9 nov");
    expect(html).toContain("hoje</text>");
  });
  it("sem pontos suficientes mostra texto", async () => {
    const html = await render(GraficoHistorico, { historico: [], selo: { selo: "formacao", descontoReal: null, precoTipico: null } });
    expect(html).not.toContain("<svg");
    expect(html).toContain("Histórico em formação");
  });
  it("com idTitulo, o título único vira <h2 id> (com e sem gráfico); sem ele, é um parágrafo", async () => {
    const titulo = "Preço por dia (R$) nos últimos 60 dias";
    const com = await render(GraficoHistorico, {}, { idTitulo: "h-historico" });
    expect(com).toMatch(new RegExp(`<h2[^>]*id="h-historico"[^>]*>${titulo.replace(/[()$]/g, "\\$&")}</h2>`));
    expect(com.split(titulo)).toHaveLength(2);
    const vazio = await render(GraficoHistorico, { historico: [], selo: { selo: "formacao", descontoReal: null, precoTipico: null } }, { idTitulo: "h-historico" });
    expect(vazio).toMatch(/<h2[^>]*id="h-historico"/);
    expect(vazio).toContain("Histórico em formação");
    const sem = await render(GraficoHistorico);
    expect(sem).not.toContain("<h2");
    expect(sem).toContain(`<p class="titulo"`);
  });
});

describe("Base", () => {
  it("tem skip link, lang, color-scheme, nav e aviso de afiliado", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" }, slots: { default: "<p>x</p>" } });
    expect(html).toContain('lang="pt-BR"');
    expect(html).toContain('name="color-scheme" content="light dark"');
    expect(html).toContain('href="#conteudo"');
    expect(html).toContain("Como funciona");
    expect(html).toContain("o Achadão ganha uma pequena comissão quando você compra pelos links das lojas. O preço para você é o mesmo, e a comissão nunca muda qual oferta aparece primeiro.");
    expect(html).not.toMatch(/\sstyle=/);
  });
  it("a navegação principal é uma nav só, com os 5 destinos, e não há mais o menu details", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste", secao: "cupons" } });
    expect(html).not.toContain("<details");
    expect(html.match(/<nav[^>]*aria-label="Principal"/g)).toHaveLength(1);
    const nav = html.slice(html.search(/<nav[^>]*aria-label="Principal"/), html.indexOf("</nav>", html.search(/<nav[^>]*aria-label="Principal"/)));
    for (const rota of ["/", "/categorias", "/salvos", "/cupons", "/mais"]) expect(nav).toContain(`href="${rota}"`);
    expect(nav.match(/aria-current="page"/g)).toHaveLength(1);
    expect(nav).toMatch(/href="\/cupons"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/cupons"/);
    expect(html).toContain("data-contador-salvos");
  });
  it("a busca é um form GET para /busca com o campo q e botão de enviar", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" } });
    expect(html).toMatch(/<form[^>]*action="\/busca"[^>]*method="get"[^>]*role="search"|<form[^>]*role="search"[^>]*action="\/busca"/);
    expect(html).toMatch(/<input[^>]*id="q"[^>]*name="q"[^>]*type="search"|<input[^>]*name="q"[^>]*id="q"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*aria-label="Buscar"|<button[^>]*aria-label="Buscar"[^>]*type="submit"/);
  });
  it("o tema vem de um script externo no head, sem defer e sem script inline", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" } });
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain('<script src="/tema.js"></script>');
    expect(head).not.toMatch(/<script[^>]*(defer|async|type="module")[^>]*src="\/tema\.js"/);
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/);
  });
  it("rodapé tem as navs Navegue e Sobre, o quadro Transparência e a linha do ©", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" } });
    const rodape = html.slice(html.indexOf("<footer"));
    expect(rodape).toMatch(/<nav[^>]*aria-label="Navegue"/);
    expect(rodape).toMatch(/<nav[^>]*aria-label="Sobre"/);
    expect(rodape).toContain('class="transparencia');
    expect(rodape).toContain("© 2026");
  });
  it("rodapé linka Como funciona, Privacidade e Termos", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" } });
    const rodape = html.slice(html.indexOf('<footer'));
    for (const rota of ["/como-funciona", "/privacidade", "/termos"]) expect(rodape).toContain(`href="${rota}"`);
  });
  it("marca tem ícone de etiqueta e a busca traz exemplos para o placeholder", async () => {
    const html = await c.renderToString(Base, { props: { titulo: "Teste" } });
    expect(html).toMatch(/class="marca"[^>]*>\s*<svg[^>]*aria-hidden="true"/);
    const m = html.match(/id="q"[^>]*data-exemplos="([^"]*)"/) ?? html.match(/data-exemplos="([^"]*)"[^>]*id="q"/);
    expect(m).not.toBeNull();
    const exemplos = JSON.parse((m?.[1] ?? "").replace(/&#34;|&quot;/g, '"')) as string[];
    expect(exemplos).toEqual([...EXEMPLOS_BUSCA]); // a lista vem de lib/animacao.ts (a mesma do teste de duração)
  });
  it("em demonstração mostra o aviso e pede noindex; fora dela, não", async () => {
    const demo = await c.renderToString(Base, { props: { titulo: "Teste", demonstracao: true } });
    expect(demo).toContain("Site em demonstração: produtos e preços de exemplo, não são ofertas reais.");
    expect(demo).toContain('<meta name="robots" content="noindex">');
    const real = await c.renderToString(Base, { props: { titulo: "Teste", demonstracao: false } });
    expect(real).not.toContain("Site em demonstração");
    expect(real).not.toContain("noindex");
  });
});

describe("página da oferta", () => {
  it("link de compra tem rel sponsored nofollow noopener", async () => {
    const pagina = (await import("../src/pages/oferta/[slug].astro")).default;
    const html = await render(pagina);
    expect(html).toMatch(/href="https:\/\/loja\.test\/produto\?aff=1"[^>]*rel="sponsored nofollow noopener"|rel="sponsored nofollow noopener"[^>]*href="https:\/\/loja\.test/);
    expect(html).toContain("Preço conferido em 5 de dez., 14:00");
  });
  it("esgotada não tem link para a loja", async () => {
    const pagina = (await import("../src/pages/oferta/[slug].astro")).default;
    const html = await render(pagina, { disponivel: false });
    expect(html).toContain("Esgotado");
    expect(html).not.toContain("loja.test");
  });

  const renderPagina = async (oferta: Partial<OfertaPublica>, demonstracao: boolean) => {
    const pagina = (await import("../src/pages/oferta/[slug].astro")).default;
    return c.renderToString(pagina, { props: { oferta: { ...base, ...oferta }, demonstracao } });
  };
  const descricao = (html: string) => /<meta name="description" content="([^"]*)"/.exec(html)?.[1];

  it.each([
    ["shopee", "Ver oferta na Shopee", "Vendido por Shopee"],
    ["mercadolivre", "Ver oferta no Mercado Livre", "Vendido por Mercado Livre"],
  ])("botão de compra e vendedor usam o nome da loja (%s)", async (loja, botao, vendido) => {
    const html = await renderPagina({ loja }, false);
    expect(html).toMatch(new RegExp(`rel="sponsored nofollow noopener"[^>]*>\\s*${botao}\\s*</a>`));
    expect(html).toContain(vendido);
  });

  it("sem imagem: caixa compacta com o ícone e o nome da categoria", async () => {
    const html = await renderPagina({ imagem: null, categoria: "Casa", categoriaSlug: "casa" }, false);
    expect(html).toMatch(/class="sem-foto grande[^"]*"/);
    expect(html).toContain('width="48"');
    expect(html).toMatch(/<span[^>]*>Casa<\/span>/);
  });

  it.each<[string, OfertaPublica["selo"], string]>([
    ["menor preço", { selo: "menor_preco", descontoReal: 25, precoTipico: 160 }, "Menor preço em 60 dias, 25% abaixo do típico."],
    ["formação", { selo: "formacao", descontoReal: null, precoTipico: null }, "Histórico em formação."],
    ["normal sem desconto", { selo: "normal", descontoReal: 0, precoTipico: 119.9 }, "Preço normal, sem desconto real."],
    ["maquiado (de inflado)", { selo: "maquiado", descontoReal: 0, precoTipico: 119.9, motivo: "de_inflado" }, "Preço “de” inflado: sem desconto real."],
    ["maquiado (alta prévia)", { selo: "maquiado", descontoReal: 3, precoTipico: 124, motivo: "alta_previa" }, "Preço subiu antes da queda: desconto real de 3%."],
  ])("meta description descreve o selo de verdade (%s)", async (_n, selo, frase) => {
    const d = descricao(await renderPagina({ selo }, false))!;
    expect(d).toContain(`Preço atual ${formatarPreco(119.9)} na Shopee.`);
    expect(d).toContain(frase);
    expect(d).not.toContain("selo de desconto real");
  });

  it("meta description de esgotada fala do último preço", async () => {
    const d = descricao(await renderPagina({ disponivel: false }, false))!;
    expect(d).toContain(`Esgotado na Shopee. Último preço registrado ${formatarPreco(119.9)}.`);
    expect(d).not.toContain("Menor preço");
  });

  it("fora da demonstração: tem JSON-LD de produto, sem aviso e sem noindex", async () => {
    const html = await renderPagina({}, false);
    expect(html).toContain('type="application/ld+json"');
    expect(html).not.toContain("data-demonstracao");
    expect(html).not.toContain("noindex");
  });

  it("em demonstração: sem JSON-LD, com aviso e noindex", async () => {
    const html = await renderPagina({ loja: "exemplo" }, true);
    expect(html).not.toContain("application/ld+json");
    expect(html).toContain("Site em demonstração: produtos e preços de exemplo, não são ofertas reais.");
    expect(html).toContain('<meta name="robots" content="noindex">');
  });
});
