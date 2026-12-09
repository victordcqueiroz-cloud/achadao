import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { constants, gzipSync } from "node:zlib";
import { DOMINIOS_PERMITIDOS, linkPermitido, type Loja } from "@achadao/core";
import { parse } from "parse5";

const LIMITE_JS_BYTES = 60 * 1024;
const DISPONIBILIDADES = ["https://schema.org/InStock", "https://schema.org/OutOfStock"];
const CABECALHOS_OBRIGATORIOS = [
  "Content-Security-Policy",
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Permissions-Policy",
  "Cross-Origin-Opener-Policy",
];

function listarHtml(pasta: string): string[] {
  const achados: string[] = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados.push(...listarHtml(caminho));
    else if (nome.endsWith(".html")) achados.push(caminho);
  }
  return achados;
}

const rotaDe = (dist: string, arquivo: string) => relative(dist, arquivo).split(sep).join("/");

const ehOferta = (rota: string) => /^oferta\/[^/]+\/index\.html$/.test(rota);
const ehLista = (rota: string) => rota === "index.html" || /^categoria\/[^/]+\/index\.html$/.test(rota) || rota === "cupons/index.html";

// O HTML é analisado com um parser de verdade: texto de atributo (og:title) ou de parágrafo nunca é
// confundido com tag. Expressões regulares sobre o HTML inteiro travavam o deploy com títulos como "<script".
type No = {
  nodeName: string;
  tagName?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: No[];
  content?: No;
  value?: string;
};

type Elemento = { tag: string; attrs: Map<string, string>; texto: string; dentroDeSvg: boolean };

function elementos(html: string): Elemento[] {
  const achados: Elemento[] = [];
  const texto = (no: No): string => (no.nodeName === "#text" ? (no.value ?? "") : (no.childNodes ?? []).map(texto).join(""));
  const visitar = (no: No, dentroDeSvg: boolean) => {
    let svg = dentroDeSvg;
    if (no.tagName !== undefined) {
      const tag = no.tagName.toLowerCase();
      achados.push({ tag, attrs: new Map((no.attrs ?? []).map((a) => [a.name.toLowerCase(), a.value])), texto: texto(no), dentroDeSvg });
      svg = dentroDeSvg || tag === "svg";
    }
    for (const filho of no.childNodes ?? []) visitar(filho, svg);
    if (no.content) visitar(no.content, svg); // conteúdo de <template>
  };
  visitar(parse(html) as unknown as No, false);
  return achados;
}

type Pagina = {
  titulo: string | undefined;
  elementos: Elemento[];
  jsonLd: unknown[];
  demonstracao: boolean;
  noindex: boolean;
};

function analisar(html: string): Pagina {
  const els = elementos(html);
  const jsonLd = els
    .filter((e) => e.tag === "script" && e.attrs.get("type") === "application/ld+json")
    .map((e) => {
      try {
        return JSON.parse(e.texto) as unknown;
      } catch {
        return null;
      }
    });
  return {
    titulo: els.find((e) => e.tag === "title")?.texto.trim(),
    elementos: els,
    jsonLd,
    demonstracao: els.some((e) => e.attrs.has("data-demonstracao")),
    noindex: els.some((e) => e.tag === "meta" && e.attrs.get("name") === "robots" && (e.attrs.get("content") ?? "").includes("noindex")),
  };
}

const LOJAS = Object.keys(DOMINIOS_PERMITIDOS) as Loja[];

/** Compartilhar pelo WhatsApp (botão da oferta): só https e exatamente o host wa.me. */
function linkWhatsApp(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname === "wa.me" && u.username === "" && u.password === "" && u.port === "";
  } catch {
    return false;
  }
}

/** href aceito: "/…" (não "//"), "#…", caminho relativo, https para um domínio de loja permitido ou https://wa.me. */
export function hrefPermitido(href: string): boolean {
  // Como o navegador: tira tab e quebra de linha de qualquer lugar e espaços/controles das pontas.
  const v = href.replace(/[\t\n\r]/g, "").replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, "");
  if (/^[/\\]{2}/.test(v)) return false; // "//host" (e "\\host") leva para outro site
  if (v.startsWith("/") || v.startsWith("#")) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return linkWhatsApp(v) || LOJAS.some((loja) => linkPermitido(loja, v));
  return !v.startsWith("\\");
}

function errosDeMarcacao(rota: string, els: Elemento[]): string[] {
  const erros: string[] = [];
  if (els.some((e) => e.tag === "script" && !e.attrs.has("src") && e.attrs.get("type") !== "application/ld+json"))
    erros.push(`${rota}: script inline (a CSP só aceita arquivos externos)`);
  if (els.some((e) => !e.dentroDeSvg && e.tag !== "svg" && e.attrs.has("style")))
    erros.push(`${rota}: atributo style= fora de <svg> (a CSP só aceita CSS externo)`);
  if (els.some((e) => !e.dentroDeSvg && e.tag === "style")) erros.push(`${rota}: elemento <style> inline (a CSP só aceita CSS externo)`);
  // O endereço não vai para o log: pode ser dado vindo das lojas.
  const ruins = els.filter((e) => e.tag === "a" && e.attrs.has("href") && !hrefPermitido(e.attrs.get("href")!)).length;
  if (ruins > 0)
    erros.push(`${rota}: ${ruins} ${ruins === 1 ? "link não permitido" : "links não permitidos"} em <a href> (só /, #, caminho relativo, https de loja permitida ou https://wa.me)`);
  return erros;
}

function errosDoProduto(blocos: unknown[]): string[] {
  if (blocos.length === 0) return ["sem JSON-LD (dados estruturados) do produto"];
  const produto = blocos.find((b): b is Record<string, unknown> => !!b && typeof b === "object" && (b as { "@type"?: unknown })["@type"] === "Product");
  if (!produto) return ["JSON-LD sem item do tipo Product (ou JSON inválido)"];
  const erros: string[] = [];
  const ofertas = produto["offers"] as Record<string, unknown> | undefined;
  if (!ofertas || typeof ofertas !== "object") return ["JSON-LD Product sem offers"];
  const preco = ofertas["price"];
  if (preco === undefined || preco === null || preco === "" || Number.isNaN(Number(preco))) erros.push("JSON-LD sem offers.price válido");
  if (ofertas["priceCurrency"] !== "BRL") erros.push('JSON-LD com priceCurrency diferente de "BRL"');
  if (!DISPONIBILIDADES.includes(String(ofertas["availability"]))) erros.push("JSON-LD sem offers.availability (InStock ou OutOfStock do schema.org)");
  return erros;
}

function jsReferenciado(dist: string, els: Elemento[]): string[] {
  const vistos = new Set<string>();
  const fila: string[] = [];
  const empilhar = (caminho: string) => {
    if (!vistos.has(caminho)) {
      vistos.add(caminho);
      fila.push(caminho);
    }
  };
  for (const e of els) {
    const js = e.tag === "script" ? e.attrs.get("src") : e.tag === "link" && e.attrs.get("rel") === "modulepreload" ? e.attrs.get("href") : undefined;
    if (js?.endsWith(".js")) empilhar(resolve(dist, "." + js));
  }
  while (fila.length > 0) {
    const atual = fila.pop()!;
    if (!existsSync(atual)) continue;
    const codigo = readFileSync(atual, "utf8");
    for (const m of codigo.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)) empilhar(resolve(dirname(atual), m[1] ?? ""));
  }
  return [...vistos];
}

function errosDeCabecalhos(dist: string): string[] {
  const arquivo = join(dist, "_headers");
  if (!existsSync(arquivo)) return ["arquivo _headers ausente (cabeçalhos de segurança não serão aplicados)"];
  const texto = readFileSync(arquivo, "utf8");
  const erros = CABECALHOS_OBRIGATORIOS.filter((c) => !new RegExp(`^\\s*${c}\\s*:`, "im").test(texto)).map((c) => `_headers sem o cabeçalho ${c}`);
  if (!/frame-ancestors\s+'none'/.test(texto)) erros.push("_headers sem frame-ancestors 'none' na Content-Security-Policy");
  if (!/object-src\s+'none'/.test(texto)) erros.push("_headers sem object-src 'none' na Content-Security-Policy");
  // Imagens só do próprio site e de hosts nomeados (CDNs das lojas): nada de "https:", "*" ou "data:".
  const imgSrc = /img-src\s+([^;\n]*)/.exec(texto)?.[1]?.trim().split(/\s+/) ?? [];
  const fonteBoa = (f: string) => f === "'self'" || /^https:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(f);
  if (imgSrc.some((f) => !fonteBoa(f))) erros.push("_headers: img-src aceita fontes amplas demais (use só 'self' e hosts https nomeados)");
  return erros;
}


export function verificarBuild(pastaDist: string): { erros: string[] } {
  const dist = resolve(pastaDist);
  const erros: string[] = [];
  if (!existsSync(dist)) return { erros: [`pasta de build não encontrada: ${pastaDist}`] };

  const paginas = listarHtml(dist).map((arquivo) => {
    return { rota: rotaDe(dist, arquivo), pagina: analisar(readFileSync(arquivo, "utf8")) };
  });
  // Modo demonstração (dados de exemplo): toda página avisa e pede noindex; ofertas sem dados estruturados.
  const demonstracao = paginas.some((p) => p.pagina.demonstracao);

  const porTitulo = new Map<string, string[]>();
  for (const { rota, pagina } of paginas) {
    const t = pagina.titulo;
    if (t === undefined || t === "") erros.push(`${rota}: página sem <title>`);
    else porTitulo.set(t, [...(porTitulo.get(t) ?? []), rota]);

    if (demonstracao) {
      if (!pagina.demonstracao) erros.push(`${rota}: sem o aviso de demonstração (outras páginas têm)`);
      if (!pagina.noindex) erros.push(`${rota}: em demonstração, mas sem <meta name="robots" content="noindex">`);
      if (ehOferta(rota) && pagina.jsonLd.length > 0) erros.push(`${rota}: em demonstração, mas com JSON-LD de produto (exemplo não é oferta real)`);
    } else if (ehOferta(rota)) for (const e of errosDoProduto(pagina.jsonLd)) erros.push(`${rota}: ${e}`);

    if (ehLista(rota)) {
      const total = jsReferenciado(dist, pagina.elementos).reduce(
        (soma, js) => soma + (existsSync(js) ? gzipSync(readFileSync(js), { level: constants.Z_BEST_COMPRESSION }).length : 0),
        0,
      );
      if (total > LIMITE_JS_BYTES) erros.push(`${rota}: ${(total / 1024).toFixed(1)} KB de JavaScript comprimido, acima do limite de 60 KB`);
    }

    erros.push(...errosDeMarcacao(rota, pagina.elementos));
  }
  for (const [t, rotas] of porTitulo) if (rotas.length > 1) erros.push(`título repetido "${t}" em: ${rotas.join(", ")}`);

  erros.push(...errosDeCabecalhos(dist));
  return { erros };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pasta = process.argv[2] ?? "apps/web/dist";
  const { erros } = verificarBuild(pasta);
  if (erros.length > 0) {
    console.error(`Verificação do build falhou (${erros.length} ${erros.length === 1 ? "erro" : "erros"}):`);
    for (const e of erros) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`Verificação do build: nenhum erro em ${pasta}.`);
}
