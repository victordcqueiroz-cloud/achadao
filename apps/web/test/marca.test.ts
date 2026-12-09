import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const raiz = (caminho: string) => fileURLToPath(new URL(`../${caminho}`, import.meta.url));

describe("logo Etiqueta A", () => {
  it("os ícones do site existem em public/", () => {
    for (const arquivo of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"]) expect(existsSync(raiz(`public/${arquivo}`)), arquivo).toBe(true);
  });

  it("o layout aponta para os ícones", () => {
    const base = readFileSync(raiz("src/layouts/Base.astro"), "utf8");
    expect(base).toContain('rel="icon" href="/favicon.svg" type="image/svg+xml"');
    expect(base).toContain('rel="icon" href="/favicon.ico"');
    expect(base).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
  });

  it("o favicon.svg é o mesmo desenho do arquivo da marca", () => {
    expect(readFileSync(raiz("public/favicon.svg"), "utf8")).toBe(readFileSync(raiz("../../docs/marca/logo-etiqueta.svg"), "utf8"));
  });
});
