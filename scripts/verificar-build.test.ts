import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gzipSync, constants } from "node:zlib";
import { randomBytes } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { verificarBuild } from "./verificar-build";

const raiz = resolve(import.meta.dirname, "..");
const CABECALHOS = [
  "/*",
  "  Content-Security-Policy: default-src 'self'; img-src 'self' https://*.mlstatic.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
  "  Strict-Transport-Security: max-age=31536000; includeSubDomains",
  "  X-Content-Type-Options: nosniff",
  "  Referrer-Policy: strict-origin-when-cross-origin",
  "  Permissions-Policy: camera=()",
  "  Cross-Origin-Opener-Policy: same-origin",
  "",
].join("\n");

const pagina = (titulo: string, corpo = "") => `<!doctype html><html><head><title>${titulo}</title></head><body>${corpo}</body></html>`;
const jsonld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const produto = (extra: Record<string, unknown> = {}) => ({
  "@context": "https://schema.org",
  "@type": "Product",
  name: "SSD",
  offers: { "@type": "Offer", price: 349, priceCurrency: "BRL", availability: "https://schema.org/InStock", ...extra },
});

const pastas: string[] = [];
let dist = "";
const escrever = (rel: string, conteudo: string | Buffer) => {
  const alvo = join(dist, rel);
  mkdirSync(dirname(alvo), { recursive: true });
  writeFileSync(alvo, conteudo);
};
beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), "verificar-"));
  pastas.push(dist);
  escrever("_headers", CABECALHOS);
  escrever("index.html", pagina("Início"));
  escrever("oferta/ssd/index.html", pagina("SSD", jsonld(produto())));
});
afterAll(() => pastas.forEach((p) => rmSync(p, { recursive: true, force: true })));

describe("verificarBuild (build mínimo)", () => {
  it("não acusa erro num build correto", () => {
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it("acusa oferta sem JSON-LD Product", () => {
    escrever("oferta/ssd/index.html", pagina("SSD"));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/oferta\/ssd.*JSON-LD/);
  });

  it.each([
    ["sem price", { price: undefined }],
    ["moeda errada", { priceCurrency: "USD" }],
    ["sem availability", { availability: undefined }],
    ["availability inválida", { availability: "em estoque" }],
  ])("acusa JSON-LD incompleto (%s)", (_n, extra) => {
    escrever("oferta/ssd/index.html", pagina("SSD", jsonld(produto(extra))));
    expect(verificarBuild(dist).erros.length).toBeGreaterThan(0);
  });

  it("aceita OutOfStock", () => {
    escrever("oferta/ssd/index.html", pagina("SSD", jsonld(produto({ availability: "https://schema.org/OutOfStock" }))));
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it("acusa títulos repetidos", () => {
    escrever("cupons/index.html", pagina("Início"));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/título repetido.*Início/i);
  });

  it("acusa mais de 60 KB de JS comprimido numa página de lista", () => {
    // bytes aleatórios não comprimem: ~70 KB depois do gzip
    escrever("_astro/grande.js", randomBytes(70 * 1024).toString("base64"));
    escrever("index.html", pagina("Início", `<script type="module" src="/_astro/grande.js"></script>`));
    expect(gzipSync(readFileSync(join(dist, "_astro/grande.js")), { level: constants.Z_BEST_COMPRESSION }).length).toBeGreaterThan(60 * 1024);
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/index\.html.*60 KB/);
  });

  it("soma o JS importado pelos módulos", () => {
    escrever("_astro/a.js", `import"./b.js";${randomBytes(40 * 1024).toString("base64")}`);
    escrever("_astro/b.js", randomBytes(40 * 1024).toString("base64"));
    escrever("cupons/index.html", pagina("Cupons", `<script type="module" src="/_astro/a.js"></script>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/cupons.*60 KB/);
  });

  it("não aplica o limite a páginas que não são de lista", () => {
    escrever("_astro/grande.js", randomBytes(70 * 1024).toString("base64"));
    escrever("termos/index.html", pagina("Termos", `<script type="module" src="/_astro/grande.js"></script>`));
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it.each([
    ["Content-Security-Policy", /Content-Security-Policy/],
    ["Strict-Transport-Security", /Strict-Transport-Security/],
    ["X-Content-Type-Options", /X-Content-Type-Options/],
    ["Referrer-Policy", /Referrer-Policy/],
    ["Permissions-Policy", /Permissions-Policy/],
    ["frame-ancestors 'none'", /frame-ancestors/],
    ["Cross-Origin-Opener-Policy", /Cross-Origin-Opener-Policy/],
    ["object-src 'none'", /object-src/],
  ])("acusa _headers sem %s", (trecho, padrao) => {
    escrever(
      "_headers",
      CABECALHOS.split("\n")
        .filter((l) => !l.trim().startsWith(trecho))
        .join("\n")
        .replace("frame-ancestors 'none'; ", trecho === "frame-ancestors 'none'" ? "" : "frame-ancestors 'none'; ")
        .replace("object-src 'none'; ", trecho === "object-src 'none'" ? "" : "object-src 'none'; "),
    );
    expect(verificarBuild(dist).erros.join("\n")).toMatch(padrao);
  });

  it("acusa _headers ausente", () => {
    rmSync(join(dist, "_headers"));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/_headers/);
  });

  it("acusa script inline, mas aceita JSON-LD e script externo", () => {
    escrever("termos/index.html", pagina("Termos", `<script type="module" src="/_astro/x.js"></script>`));
    escrever("_astro/x.js", "");
    expect(verificarBuild(dist).erros).toEqual([]);
    escrever("termos/index.html", pagina("Termos", `<script>alert(1)</script>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*script inline/i);
  });

  it("acusa style= fora de svg, mas aceita dentro de svg", () => {
    escrever("termos/index.html", pagina("Termos", `<svg><rect style="fill:red"/></svg>`));
    expect(verificarBuild(dist).erros).toEqual([]);
    escrever("termos/index.html", pagina("Termos", `<p style="color:red">x</p>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*style=/i);
  });
});

describe("verificarBuild: HTML analisado com parser (M3)", () => {
  const comOg = (titulo: string, corpo: string) =>
    `<!doctype html><html><head><title>${titulo}</title><meta property="og:title" content="${titulo}"></head><body>${corpo}</body></html>`;

  it("título com <script e style= no og:title e no texto não trava a publicação", () => {
    const t = `Capa <script> iPhone style="x" <style>`;
    escrever("oferta/capa/index.html", comOg(t.replace(/"/g, "&quot;"), `<h1>Capa &lt;script&gt; iPhone</h1><p>texto com style= e <b>onde style=1</b></p>${jsonld(produto())}`));
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it("título com <script> em atributo alt também não trava", () => {
    escrever("termos/index.html", pagina("Termos", `<img src="/a.png" alt="<script>alert(1)</script> style=x">`));
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it("script inline de verdade continua acusado, inclusive com type=module", () => {
    escrever("termos/index.html", pagina("Termos", `<p>x</p><script type="module">alert(1)</script>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*script inline/i);
  });

  it("JSON-LD com src não esconde script inline em outra tag", () => {
    escrever("termos/index.html", pagina("Termos", `${jsonld({ a: 1 })}<div><script>alert(1)</script></div>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*script inline/i);
  });

  it("style= de verdade fora de svg continua acusado, mesmo depois de um svg", () => {
    escrever("termos/index.html", pagina("Termos", `<svg><rect style="fill:red"/></svg><div STYLE="color:red">x</div>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*style=/i);
  });

  it("texto data-demonstracao num título não liga o modo demonstração", () => {
    escrever("oferta/ssd/index.html", `<!doctype html><html><head><title>SSD</title><meta property="og:title" content="SSD data-demonstracao x"></head><body>${jsonld(produto())}</body></html>`);
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it("acusa elemento <style> fora de svg", () => {
    escrever("termos/index.html", pagina("Termos", `<style>p{color:red}</style>`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*<style>/i);
  });
});

describe("verificarBuild: links (M2)", () => {
  const comLink = (href: string) => pagina("Termos", `<a href="${href}">x</a>`);

  it.each(["/", "/oferta/ssd", "#conteudo", "oferta/ssd", "../termos", "https://shopee.com.br/p/1", "https://s.shopee.com.br/abc", "https://produto.mercadolivre.com.br/x", "https://example.com/a", "https://wa.me/?text=Caf%C3%A9%20https%3A%2F%2Fachadao.test%2Foferta%2Fcafe"])(
    "aceita %s",
    (href) => {
      escrever("termos/index.html", comLink(href));
      expect(verificarBuild(dist).erros).toEqual([]);
    },
  );

  it.each([
    "javascript:alert(5)",
    " javascript:alert(5)",
    "java&#9;script:alert(5)",
    "JAVASCRIPT:alert(5)",
    "data:text/html,x",
    "//golpe.com/x",
    "/\\golpe.com/x",
    "\\\\golpe.com",
    "http://shopee.com.br/p/1",
    "https://golpe.com/x",
    "https://shopee.com.br.golpe.com/x",
    "mailto:a@b.c",
    "http://wa.me/?text=x",
    "https://wa.me.golpe.com/?text=x",
    "https://wa.me@golpe.com/x",
    "https://api.wa.me/x",
  ])("acusa %s", (href) => {
    escrever("termos/index.html", comLink(href));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*link/i);
  });
});

describe("verificarBuild: CSP de imagens (M1)", () => {
  it.each(["https:", "*", "http:", "data:", "https://*"])("acusa img-src com %s", (fonte) => {
    escrever("_headers", CABECALHOS.replace("img-src 'self'", `img-src 'self' ${fonte}`));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/img-src/);
  });
});

describe("verificarBuild (modo demonstração)", () => {
  const AVISO = `<p data-demonstracao role="note">Site em demonstração</p>`;
  const NOINDEX = `<meta name="robots" content="noindex">`;
  const demo = (titulo: string, corpo = "") =>
    `<!doctype html><html><head><title>${titulo}</title>${NOINDEX}</head><body>${AVISO}${corpo}</body></html>`;
  beforeEach(() => {
    escrever("index.html", demo("Início"));
    escrever("oferta/ssd/index.html", demo("SSD"));
  });

  it("não exige JSON-LD nas ofertas", () => {
    expect(verificarBuild(dist).erros).toEqual([]);
  });

  it("acusa JSON-LD de produto numa oferta de exemplo", () => {
    escrever("oferta/ssd/index.html", demo("SSD", jsonld(produto())));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/oferta\/ssd.*demonstração.*JSON-LD/);
  });

  it("acusa página sem o aviso quando outras o têm", () => {
    escrever("termos/index.html", pagina("Termos"));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*aviso de demonstração/);
  });

  it("acusa página em demonstração sem noindex", () => {
    escrever("termos/index.html", `<!doctype html><html><head><title>Termos</title></head><body>${AVISO}</body></html>`);
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/termos.*noindex/);
  });

  it("fora da demonstração continua exigindo JSON-LD", () => {
    escrever("index.html", pagina("Início"));
    escrever("oferta/ssd/index.html", pagina("SSD"));
    expect(verificarBuild(dist).erros.join("\n")).toMatch(/oferta\/ssd.*JSON-LD/);
  });
});

describe("site real", () => {
  it("catálogo vazio: constrói, mostra o estado vazio e não tem erros", () => {
    const tmp = mkdtempSync(join(tmpdir(), "snapshot-vazio-"));
    pastas.push(tmp);
    const snap = join(tmp, "snapshot.json");
    writeFileSync(snap, JSON.stringify({ geradoEm: "2026-12-06T00:00:00.000Z", ofertas: [], categorias: [], quedas: [] }));
    const saida = join(tmp, "dist");
    execFileSync("npx", ["astro", "build", "--outDir", saida], {
      cwd: join(raiz, "apps/web"),
      env: { ...process.env, SNAPSHOT_PATH: snap },
      stdio: "pipe",
    });
    expect(readFileSync(join(saida, "index.html"), "utf8")).toContain("Ainda não há ofertas por aqui");
    expect(verificarBuild(saida).erros).toEqual([]);
  });
});
