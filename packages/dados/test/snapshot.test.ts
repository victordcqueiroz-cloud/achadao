import { describe, expect, it } from "vitest";
import { exportarSnapshot, RepositorioMemoria, type OfertaSalva } from "../src/index";

const AGORA = new Date("2026-12-05T12:00:00Z");
const dias = (n: number) => new Date(AGORA.getTime() - n * 24 * 60 * 60 * 1000);

function oferta(p: Partial<OfertaSalva> = {}): OfertaSalva {
  return {
    id: "id-interno-1",
    slug: "fone-1",
    loja: "exemplo",
    idNaLoja: "id_na_loja_secreto",
    titulo: "Fone",
    categoria: "Eletrônicos",
    preco: 100,
    precoDe: 150,
    frete: 0,
    imagem: null,
    link: "https://example.com/a1",
    disponivel: true,
    vendedorOficial: true,
    selo: { selo: "normal", descontoReal: 5, precoTipico: 105 },
    ultimaConferencia: AGORA,
    historico: [],
    ...p,
  };
}

async function repoCom(...ofertas: OfertaSalva[]) {
  const repo = new RepositorioMemoria();
  for (const o of ofertas) await repo.salvar(o);
  return repo;
}

describe("exportarSnapshot", () => {
  it("catálogo vazio gera snapshot válido", async () => {
    const s = await exportarSnapshot(new RepositorioMemoria(), AGORA);
    expect(s).toEqual({ geradoEm: AGORA.toISOString(), ofertas: [], categorias: [], quedas: [] });
  });

  it("não vaza campos internos nem chaves", async () => {
    const repo = await repoCom(oferta());
    const texto = JSON.stringify(await exportarSnapshot(repo, AGORA));
    expect(texto).not.toContain("service_role");
    expect(texto).not.toContain("id_na_loja");
    expect(texto).not.toContain("idNaLoja");
    expect(texto).not.toContain("id-interno-1");
    expect(Object.keys(JSON.parse(texto).ofertas[0]).sort()).toEqual(
      [
        "categoria", "categoriaSlug", "disponivel", "frete", "historico", "imagem", "link",
        "loja", "preco", "precoDe", "selo", "slug", "titulo", "ultimaConferencia", "vendedorOficial",
      ].sort(),
    );
  });

  it("converte datas para ISO e limita o histórico a 60 dias", async () => {
    const repo = await repoCom(
      oferta({
        historico: [
          { em: dias(70), preco: 300 },
          { em: dias(59), preco: 120 },
          { em: dias(1), preco: 100 },
        ],
      }),
    );
    const [o] = (await exportarSnapshot(repo, AGORA)).ofertas;
    expect(o!.ultimaConferencia).toBe(AGORA.toISOString());
    expect(o!.historico).toEqual([
      { em: dias(59).toISOString(), preco: 120 },
      { em: dias(1).toISOString(), preco: 100 },
    ]);
  });

  it("categorias ordenadas por nome, com slug e total incluindo indisponíveis", async () => {
    const repo = await repoCom(
      oferta({ id: "1", idNaLoja: "a", slug: "a", categoria: "Moda" }),
      oferta({ id: "2", idNaLoja: "b", slug: "b", categoria: "Eletrônicos" }),
      oferta({ id: "3", idNaLoja: "c", slug: "c", categoria: "Eletrônicos", disponivel: false }),
      oferta({ id: "4", idNaLoja: "d", slug: "d", categoria: "Água" }),
    );
    const s = await exportarSnapshot(repo, AGORA);
    expect(s.categorias).toEqual([
      { slug: "agua", nome: "Água", total: 1 },
      { slug: "eletronicos", nome: "Eletrônicos", total: 2 },
      { slug: "moda", nome: "Moda", total: 1 },
    ]);
    expect(s.ofertas.find((o) => o.slug === "b")!.categoriaSlug).toBe("eletronicos");
  });

  it("ordena ofertas por descontoReal desc (nulos por último) e depois título", async () => {
    const sel = (d: number | null) => ({ selo: "normal" as const, descontoReal: d, precoTipico: null });
    const repo = await repoCom(
      oferta({ id: "1", idNaLoja: "a", slug: "a", titulo: "Z", selo: sel(10) }),
      oferta({ id: "2", idNaLoja: "b", slug: "b", titulo: "B", selo: sel(null) }),
      oferta({ id: "3", idNaLoja: "c", slug: "c", titulo: "A", selo: sel(null) }),
      oferta({ id: "4", idNaLoja: "d", slug: "d", titulo: "Y", selo: sel(30) }),
      oferta({ id: "5", idNaLoja: "e", slug: "e", titulo: "X", selo: sel(10) }),
    );
    const s = await exportarSnapshot(repo, AGORA);
    expect(s.ofertas.map((o) => o.titulo)).toEqual(["Y", "X", "Z", "A", "B"]);
  });

  it("quedas: só disponíveis com preço abaixo do ponto anterior, maior queda primeiro, máx 12", async () => {
    const mk = (n: number, anterior: number, atual: number, extra: Partial<OfertaSalva> = {}) =>
      oferta({
        id: `q${n}`, idNaLoja: `q${n}`, slug: `q${n}`, titulo: `Q${n}`, preco: atual,
        historico: [
          { em: dias(3), preco: anterior },
          { em: dias(1), preco: atual },
        ],
        ...extra,
      });
    const lista: OfertaSalva[] = [];
    for (let i = 1; i <= 14; i++) lista.push(mk(i, 100, 100 - i)); // quedas de 1% a 14%
    lista.push(mk(20, 100, 50, { disponivel: false })); // indisponível
    lista.push(mk(21, 100, 100)); // igual
    lista.push(mk(22, 100, 120)); // subiu
    lista.push(oferta({ id: "s", idNaLoja: "s", slug: "s", titulo: "Sem", historico: [{ em: dias(1), preco: 100 }] }));
    const s = await exportarSnapshot(await repoCom(...lista), AGORA);
    expect(s.quedas).toHaveLength(12);
    expect(s.quedas[0]).toEqual({ slug: "q14", titulo: "Q14", preco: 86, queda: 14 });
    expect(s.quedas.map((q) => q.queda)).toEqual([14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  });
});
