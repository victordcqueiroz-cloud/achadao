import { describe, expect, it } from "vitest";
import { validarOferta } from "@achadao/core";
import { ColetorExemplo } from "../src/exemplo";

const slot = (h: number) => new Date(Date.UTC(2026, 2, 10, h));
const coletar = (semente: number, h: number) =>
  new ColetorExemplo(semente, { agora: () => slot(h), fim: slot(14) }).coletar();

describe("ColetorExemplo", () => {
  it("gera 40 ofertas válidas em 8 categorias", async () => {
    const o = await coletar(1, 10);
    expect(o).toHaveLength(40);
    expect(new Set(o.map((x) => x.categoria)).size).toBe(8);
    expect(o.every((x) => validarOferta(x).ok)).toBe(true);
    expect(new Set(o.map((x) => x.idNaLoja)).size).toBe(40);
  });
  it("é determinístico e varia entre slots de 2h", async () => {
    expect(await coletar(1, 10)).toEqual(await coletar(1, 11));
    const a = await coletar(1, 10);
    const b = await coletar(1, 12);
    expect(a.map((x) => x.preco)).not.toEqual(b.map((x) => x.preco));
  });
  it("tem variedade de cenários", async () => {
    const o = await coletar(1, 10);
    expect(o.some((x) => (x.frete ?? 0) > 0)).toBe(true);
    expect(o.some((x) => !x.vendedorOficial)).toBe(true);
    expect(o.some((x) => x.precoDe !== null && x.precoDe > 1.5 * x.preco)).toBe(true);
    const par = slot(10); // 2h-slot par
    const impar = slot(12); // slot seguinte (ímpar)
    const indisp = async (d: Date) =>
      (await new ColetorExemplo(1, { agora: () => d, fim: slot(14) }).coletar()).filter((x) => !x.disponivel).length;
    const [a, b] = [await indisp(par), await indisp(impar)];
    expect(a + b).toBe(1);
  });
  it("o produto novo só aparece nos últimos 10 dias antes do fim", async () => {
    const fim = slot(10);
    const longe = await new ColetorExemplo(1, { agora: () => new Date(fim.getTime() - 20 * 24 * 3600_000), fim }).coletar();
    expect(longe).toHaveLength(39);
  });
  it("preços estáveis variam no máximo 3% em torno do base", async () => {
    for (const h of [0, 2, 4, 6, 8, 10]) {
      const [tv] = await coletar(1, h); // ex-001, Smart TV, base 2299, sem cenário especial
      expect(Math.abs(tv!.preco - 2299) / 2299).toBeLessThanOrEqual(0.03);
    }
  });
  it("sem fim (coleta contínua) os cenários se repetem a cada 60 dias", async () => {
    const t = Date.UTC(2026, 2, 10, 10);
    const ciclo = 60 * 24 * 3600_000;
    const a = await new ColetorExemplo(1, { agora: () => new Date(t) }).coletar();
    const b = await new ColetorExemplo(1, { agora: () => new Date(t + ciclo) }).coletar();
    expect(a.map((x) => x.idNaLoja)).toEqual(b.map((x) => x.idNaLoja));
  });
});

describe("ColetorExemplo: ausência esgota", () => {
  it("catálogo completo: quem some da coleta fica indisponível", () => {
    expect(new ColetorExemplo(1).ausenciaEsgota).toBe(true);
  });
});
