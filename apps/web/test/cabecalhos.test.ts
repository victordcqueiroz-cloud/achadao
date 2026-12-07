import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOMINIOS_IMAGEM, type Loja } from "@achadao/core";
import { describe, expect, it } from "vitest";

const texto = readFileSync(join(import.meta.dirname, "../public/_headers"), "utf8");
const cabecalho = (nome: string) => new RegExp(`^\\s*${nome}\\s*:\\s*(.*)$`, "im").exec(texto)?.[1]?.trim();
const csp = cabecalho("Content-Security-Policy") ?? "";
const diretiva = (nome: string) =>
  csp
    .split(";")
    .map((d) => d.trim().split(/\s+/))
    .find(([n]) => n === nome)
    ?.slice(1) ?? [];

describe("_headers", () => {
  const imgSrc = diretiva("img-src");
  // A validação aceita o host e qualquer subdomínio dele: a CSP precisa cobrir os dois.
  const cobre = (host: string) =>
    imgSrc.some((f) => f === `https://${host}` || (f.startsWith("https://*.") && host.endsWith("." + f.slice("https://*.".length))));

  it("img-src: só 'self' e hosts https nomeados (sem https: genérico, * ou data:) (M1)", () => {
    expect(imgSrc[0]).toBe("'self'");
    for (const f of imgSrc.slice(1)) expect(f).toMatch(/^https:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/);
  });

  it.each((Object.keys(DOMINIOS_IMAGEM) as Loja[]).filter((l) => l !== "exemplo"))("img-src cobre os CDNs de imagem aceitos para %s", (loja) => {
    for (const d of DOMINIOS_IMAGEM[loja]) {
      expect(cobre(d), d).toBe(true);
      expect(cobre(`qualquer.${d}`), `*.${d}`).toBe(true);
    }
  });

  it("object-src 'none' e Cross-Origin-Opener-Policy same-origin (B7)", () => {
    expect(diretiva("object-src")).toEqual(["'none'"]);
    expect(cabecalho("Cross-Origin-Opener-Policy")).toBe("same-origin");
  });

  it("mantém HSTS com includeSubDomains (efeito explicado no guia)", () => {
    expect(cabecalho("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains");
  });
});
