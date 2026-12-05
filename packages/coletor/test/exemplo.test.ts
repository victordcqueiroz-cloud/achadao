import { describe, expect, it } from "vitest";
import { validarOferta } from "@achadao/core";
import { ColetorExemplo } from "../src/exemplo";

const slot = (h: number) => new Date(Date.UTC(2026, 2, 10, h));
const coletar = (semente: number, h: number) =>
  new ColetorExemplo(semente, { agora: () => slot(h) }).coletar();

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
    expect(o.some((x) => x.frete > 0)).toBe(true);
    expect(o.some((x) => !x.vendedorOficial)).toBe(true);
    expect(o.some((x) => x.precoDe !== null && x.precoDe > 1.5 * x.preco)).toBe(true);
    const par = slot(10); // 2h-slot par
    const impar = slot(12); // slot seguinte (ímpar)
    const indisp = async (d: Date) =>
      (await new ColetorExemplo(1, { agora: () => d }).coletar()).filter((x) => !x.disponivel).length;
    const [a, b] = [await indisp(par), await indisp(impar)];
    expect(a + b).toBe(1);
  });
});
