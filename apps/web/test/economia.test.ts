import { describe, expect, it } from "vitest";
import type { OfertaPublica } from "@achadao/dados";
import { economia } from "../src/lib/economia";

const o = (selo: OfertaPublica["selo"], preco = 100): Pick<OfertaPublica, "preco" | "selo"> => ({ preco, selo });

describe("economia", () => {
  it("desconto real: típico menos preço", () => {
    expect(economia(o({ selo: "menor_preco", descontoReal: 25, precoTipico: 150 }))).toBe(50);
    expect(economia(o({ selo: "normal", descontoReal: 10, precoTipico: 111.11 }, 99.99))).toBe(11.12);
  });
  it("arredonda em centavos (sem ruído de ponto flutuante)", () => {
    expect(economia(o({ selo: "menor_preco", descontoReal: 3, precoTipico: 0.3 }, 0.1))).toBe(0.2);
  });
  it("maquiado com descontoReal 0: nada", () => {
    expect(economia(o({ selo: "maquiado", descontoReal: 0, precoTipico: 150, motivo: "alta_previa" } as OfertaPublica["selo"]))).toBeNull();
  });
  it("típico nulo: nada", () => {
    expect(economia(o({ selo: "formacao", descontoReal: null, precoTipico: null } as unknown as OfertaPublica["selo"]))).toBeNull();
    expect(economia(o({ selo: "menor_preco", descontoReal: 5, precoTipico: null } as unknown as OfertaPublica["selo"]))).toBeNull();
  });
  it("típico menor ou igual ao preço: nada", () => {
    expect(economia(o({ selo: "menor_preco", descontoReal: 5, precoTipico: 100 }))).toBeNull();
    expect(economia(o({ selo: "menor_preco", descontoReal: 5, precoTipico: 90 }))).toBeNull();
  });
});
