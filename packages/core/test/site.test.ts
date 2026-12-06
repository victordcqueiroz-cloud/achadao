import { describe, expect, it } from "vitest";
import { urlDoSite } from "../src/index";

describe("urlDoSite", () => {
  it("usa o padrão sem SITE_URL", () => {
    expect(urlDoSite(undefined)).toBe("https://achadao.pages.dev");
    expect(urlDoSite("")).toBe("https://achadao.pages.dev");
  });
  it("usa SITE_URL quando definida, sem barra no fim", () => {
    expect(urlDoSite("https://achadao.com.br/")).toBe("https://achadao.com.br");
    expect(urlDoSite(" https://ofertas.exemplo.dev ")).toBe("https://ofertas.exemplo.dev");
  });
  it("recusa endereço inválido ou sem https", () => {
    expect(() => urlDoSite("achadao.com.br")).toThrow(/SITE_URL/);
    expect(() => urlDoSite("http://achadao.com.br")).toThrow(/https/);
    expect(() => urlDoSite("https://achadao.com.br/loja")).toThrow(/SITE_URL/);
  });
});
