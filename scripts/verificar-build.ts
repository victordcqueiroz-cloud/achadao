import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { constants, gzipSync } from "node:zlib";

const LIMITE_JS_BYTES = 60 * 1024;
const DISPONIBILIDADES = ["https://schema.org/InStock", "https://schema.org/OutOfStock"];
const CABECALHOS_OBRIGATORIOS = [
  "Content-Security-Policy",
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Permissions-Policy",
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

function extrairJsonLd(html: string): unknown[] {
  const blocos: unknown[] = [];
  for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      blocos.push(JSON.parse(m[1] ?? ""));
    } catch {
      blocos.push(null);
    }
  }
  return blocos;
}

function errosDoProduto(html: string): string[] {
  const blocos = extrairJsonLd(html);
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

function jsReferenciado(dist: string, html: string): string[] {
  const vistos = new Set<string>();
  const fila: string[] = [];
  const empilhar = (caminho: string) => {
    if (!vistos.has(caminho)) {
      vistos.add(caminho);
      fila.push(caminho);
    }
  };
  for (const m of html.matchAll(/<script\b[^>]*\ssrc="([^"]+\.js)"/g)) empilhar(resolve(dist, "." + (m[1] ?? "")));
  for (const m of html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+\.js)"/g)) empilhar(resolve(dist, "." + (m[1] ?? "")));
  while (fila.length > 0) {
    const atual = fila.pop()!;
    if (!existsSync(atual)) continue;
    const codigo = readFileSync(atual, "utf8");
    for (const m of codigo.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)) empilhar(resolve(dirname(atual), m[1] ?? ""));
  }
  return [...vistos];
}

function titulo(html: string): string | undefined {
  return /<title>([\s\S]*?)<\/title>/.exec(html)?.[1]?.trim();
}

function errosDeCabecalhos(dist: string): string[] {
  const arquivo = join(dist, "_headers");
  if (!existsSync(arquivo)) return ["arquivo _headers ausente (cabeçalhos de segurança não serão aplicados)"];
  const texto = readFileSync(arquivo, "utf8");
  const erros = CABECALHOS_OBRIGATORIOS.filter((c) => !new RegExp(`^\\s*${c}\\s*:`, "im").test(texto)).map((c) => `_headers sem o cabeçalho ${c}`);
  if (!/frame-ancestors\s+'none'/.test(texto)) erros.push("_headers sem frame-ancestors 'none' na Content-Security-Policy");
  return erros;
}

const temAvisoDemonstracao = (html: string) => /<[^>]*\sdata-demonstracao(?=[\s>=])/.test(html);
const temNoindex = (html: string) => /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html);

export function verificarBuild(pastaDist: string): { erros: string[] } {
  const dist = resolve(pastaDist);
  const erros: string[] = [];
  if (!existsSync(dist)) return { erros: [`pasta de build não encontrada: ${pastaDist}`] };

  const paginas = listarHtml(dist).map((arquivo) => ({ rota: rotaDe(dist, arquivo), html: readFileSync(arquivo, "utf8") }));
  // Modo demonstração (dados de exemplo): toda página avisa e pede noindex; ofertas sem dados estruturados.
  const demonstracao = paginas.some((p) => temAvisoDemonstracao(p.html));

  const porTitulo = new Map<string, string[]>();
  for (const { rota, html } of paginas) {
    const t = titulo(html);
    if (t === undefined || t === "") erros.push(`${rota}: página sem <title>`);
    else porTitulo.set(t, [...(porTitulo.get(t) ?? []), rota]);

    if (demonstracao) {
      if (!temAvisoDemonstracao(html)) erros.push(`${rota}: sem o aviso de demonstração (outras páginas têm)`);
      if (!temNoindex(html)) erros.push(`${rota}: em demonstração, mas sem <meta name="robots" content="noindex">`);
      if (ehOferta(rota) && extrairJsonLd(html).length > 0) erros.push(`${rota}: em demonstração, mas com JSON-LD de produto (exemplo não é oferta real)`);
    } else if (ehOferta(rota)) for (const e of errosDoProduto(html)) erros.push(`${rota}: ${e}`);

    if (ehLista(rota)) {
      const total = jsReferenciado(dist, html).reduce(
        (soma, js) => soma + (existsSync(js) ? gzipSync(readFileSync(js), { level: constants.Z_BEST_COMPRESSION }).length : 0),
        0,
      );
      if (total > LIMITE_JS_BYTES) erros.push(`${rota}: ${(total / 1024).toFixed(1)} KB de JavaScript comprimido, acima do limite de 60 KB`);
    }

    for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
      const attrs = m[1] ?? "";
      if (!/\bsrc\s*=/.test(attrs) && !/type="application\/ld\+json"/.test(attrs)) {
        erros.push(`${rota}: script inline (a CSP só aceita arquivos externos)`);
        break;
      }
    }
    if (/\sstyle\s*=/.test(html.replace(/<svg\b[\s\S]*?<\/svg>/g, ""))) erros.push(`${rota}: atributo style= fora de <svg> (a CSP só aceita CSS externo)`);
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
