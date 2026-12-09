import { describe, expect, it } from "vitest";
import { buscar, emAlta, marcarTrecho, sugerirCategorias, type ItemBusca } from "../src/lib/busca";
import { seloCurto } from "../src/lib/selo-curto";

const item = (slug: string, titulo: string, categoria: string, categoriaSlug: string): ItemBusca => ({
  slug,
  titulo,
  categoria,
  categoriaSlug,
  loja: "Shopee",
  preco: 10,
  imagem: null,
  frete: 0,
  disponivel: true,
  seloCurto: "Preço normal",
  seloTexto: "Preço normal, sem desconto real",
  precoDe: null,
  seloVariante: "neutro",
});

const indice: ItemBusca[] = [
  item("a", "Fone Bluetooth", "Áudio", "audio"),
  item("b", "Fone com fio", "Áudio", "audio"),
  item("c", "Mouse Gamer", "Informática", "informatica"),
  item("d", "Mouse sem fio", "Informática", "informatica"),
  item("e", "Mouse pad", "Games", "games"),
  item("f", "Cafeteira Elétrica", "Casa", "casa"),
];

describe("marcarTrecho", () => {
  it('acha "cafe" em "Cafeteira Elétrica" e devolve os pedaços originais', () => {
    expect(marcarTrecho("Cafeteira Elétrica", "cafe")).toEqual({ antes: "", marcado: "Cafe", depois: "teira Elétrica" });
  });
  it('acha com acento no título ("Café") e mantém o texto original', () => {
    expect(marcarTrecho("Pó de Café Forte", "cafe")).toEqual({ antes: "Pó de ", marcado: "Café", depois: " Forte" });
    expect(marcarTrecho("Pó de Café Forte", "CAFÉ")).toEqual({ antes: "Pó de ", marcado: "Café", depois: " Forte" });
  });
  it("devolve null sem achar ou com termo vazio", () => {
    expect(marcarTrecho("Mouse Gamer", "teclado")).toBeNull();
    expect(marcarTrecho("Mouse Gamer", "   ")).toBeNull();
  });
  it("mapeia as posições quando o título tem letras decompostas", () => {
    const decomposto = "Café forte"; // "e" + acento combinante
    expect(marcarTrecho(decomposto, "forte")).toEqual({ antes: "Café ", marcado: "forte", depois: "" });
  });
});

describe("buscar", () => {
  it('"  FONE  " acha "Fone"', () => {
    expect(buscar(indice, "  FONE  ").map((i) => i.slug)).toEqual(["a", "b"]);
  });
  it("sem termo não devolve nada e respeita o limite", () => {
    expect(buscar(indice, "   ")).toEqual([]);
    expect(buscar(indice, "e", 1)).toHaveLength(1);
  });
  it("ignora acento e maiúsculas, procura também na categoria e exige todas as palavras", () => {
    expect(buscar(indice, "AUDIO fone").map((i) => i.slug)).toEqual(["a", "b"]);
    expect(buscar(indice, "informatica mouse gamer").map((i) => i.slug)).toEqual(["c"]);
    expect(buscar(indice, "mouse fone")).toEqual([]);
  });
});

describe("sugerirCategorias", () => {
  it("lista categorias com resultado, da que tem mais para a que tem menos, e respeita o máximo", () => {
    expect(sugerirCategorias(indice, "mou")).toEqual([
      { nome: "Informática", slug: "informatica", total: 2 },
      { nome: "Games", slug: "games", total: 1 },
    ]);
    expect(sugerirCategorias(indice, "mou", 1)).toHaveLength(1);
  });
  it("devolve vazio quando nada bate", () => {
    expect(sugerirCategorias(indice, "zzz")).toEqual([]);
  });
});

describe("emAlta", () => {
  it("devolve as categorias com mais ofertas, desempate pelo nome, até n", () => {
    const r = emAlta(indice, 2);
    expect(r).toEqual([
      { nome: "Áudio", slug: "audio", total: 2 },
      { nome: "Informática", slug: "informatica", total: 2 },
    ]);
    expect(emAlta(indice)).toHaveLength(4);
  });
});

describe("seloCurto", () => {
  it("usa o sinal de menos e só mostra percentual com desconto real", () => {
    expect(seloCurto({ selo: "menor_preco", descontoReal: 25, precoTipico: 160 }).curto).toBe("−25% · menor em 60 dias");
    expect(seloCurto({ selo: "normal", descontoReal: 0, precoTipico: 120 })).toMatchObject({ curto: "Preço normal", variante: "neutro" });
    expect(seloCurto({ selo: "formacao", descontoReal: null, precoTipico: null }).variante).toBe("formacao");
    expect(seloCurto({ selo: "maquiado", descontoReal: 4, precoTipico: 125, motivo: "de_inflado" }).curto).toBe("“De” inflado · real −4%");
  });
});
