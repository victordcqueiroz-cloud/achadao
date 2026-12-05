import { describe, expect, it } from "vitest";
import { RepositorioMemoria, type OfertaSalva } from "../src/index";

function oferta(p: Partial<OfertaSalva> = {}): OfertaSalva {
  return {
    id: "1",
    slug: "fone-1",
    loja: "exemplo",
    idNaLoja: "A1",
    titulo: "Fone",
    categoria: "audio",
    preco: 100,
    precoDe: 150,
    frete: 0,
    imagem: null,
    link: "https://exemplo.com/a1",
    disponivel: true,
    vendedorOficial: false,
    selo: { selo: "normal", descontoReal: null, precoTipico: null },
    ultimaConferencia: new Date("2026-12-05T10:00:00Z"),
    historico: [{ em: new Date("2026-12-05T10:00:00Z"), preco: 100 }],
    ...p,
  };
}

describe("RepositorioMemoria", () => {
  it("salva e lista por loja", async () => {
    const r = new RepositorioMemoria();
    await r.salvar(oferta());
    await r.salvar(oferta({ id: "2", slug: "x-2", idNaLoja: "B2", loja: "shopee" }));
    const lista = await r.listarPorLoja("exemplo");
    expect(lista.map((o) => o.idNaLoja)).toEqual(["A1"]);
  });

  it("salvar de novo a mesma (loja, idNaLoja) atualiza em vez de duplicar", async () => {
    const r = new RepositorioMemoria();
    await r.salvar(oferta());
    await r.salvar(oferta({ preco: 90 }));
    const lista = await r.listarPorLoja("exemplo");
    expect(lista).toHaveLength(1);
    expect(lista[0]?.preco).toBe(90);
  });

  it("salvar com id diferente para (loja, idNaLoja) existente lança erro", async () => {
    const r = new RepositorioMemoria();
    await r.salvar(oferta());
    await expect(r.salvar(oferta({ id: "outro" }))).rejects.toThrow(/id/);
    expect(await r.listarPorLoja("exemplo")).toHaveLength(1);
  });

  it("marcarIndisponivel muda disponivel sem apagar", async () => {
    const r = new RepositorioMemoria();
    await r.salvar(oferta());
    const em = new Date("2026-12-06T00:00:00Z");
    await r.marcarIndisponivel(["1"], em);
    const lista = await r.listarPorLoja("exemplo");
    expect(lista).toHaveLength(1);
    expect(lista[0]?.disponivel).toBe(false);
    expect(lista[0]?.ultimaConferencia).toEqual(em);
  });

  it("listarPublicas devolve também as indisponíveis", async () => {
    const r = new RepositorioMemoria();
    await r.salvar(oferta());
    await r.salvar(oferta({ id: "2", slug: "x-2", idNaLoja: "B2", disponivel: false }));
    expect(await r.listarPublicas()).toHaveLength(2);
  });

  it("não vaza estado interno por referência", async () => {
    const r = new RepositorioMemoria();
    await r.salvar(oferta());
    const [a] = await r.listarPublicas();
    a!.preco = 1;
    a!.historico.push({ em: new Date(), preco: 1 });
    const [b] = await r.listarPublicas();
    expect(b?.preco).toBe(100);
    expect(b?.historico).toHaveLength(1);
  });
});
