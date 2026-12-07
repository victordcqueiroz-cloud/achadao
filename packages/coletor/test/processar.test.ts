import { describe, expect, it } from "vitest";
import type { OfertaColetada } from "@achadao/core";
import { RepositorioMemoria } from "@achadao/dados";
import { LIMITE_OFERTAS_POR_COLETA, processarColeta } from "../src/processar";
import type { Coletor } from "../src/coletor";

const oferta = (id: string, preco: number, extra: Partial<OfertaColetada> = {}): OfertaColetada => ({
  loja: "exemplo",
  idNaLoja: id,
  titulo: `Produto ${id}`,
  categoria: "Casa",
  preco,
  precoDe: null,
  frete: 0,
  imagem: null,
  link: `https://example.com/p/${id}`,
  disponivel: true,
  vendedorOficial: true,
  ...extra,
});
const coletorCom = (ofertas: OfertaColetada[]): Coletor => ({
  loja: "exemplo",
  coletar: async () => ofertas,
});
const dia = (n: number) => new Date(Date.UTC(2026, 0, n, 12));

describe("processarColeta", () => {
  it("grava histórico, recalcula selo e atualiza ultimaConferencia reaproveitando id e slug", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletorCom([oferta("a", 100)]), repo, dia(1));
    const [antes] = await repo.listarPorLoja("exemplo");
    const rel = await processarColeta(coletorCom([oferta("a", 90)]), repo, dia(2));
    const lista = await repo.listarPorLoja("exemplo");
    expect(rel).toMatchObject({ loja: "exemplo", salvas: 1, indisponiveis: 0, erro: null });
    expect(lista).toHaveLength(1);
    const o = lista[0]!;
    expect(o.id).toBe(antes!.id);
    expect(o.slug).toBe(antes!.slug);
    expect(o.historico.map((p) => p.preco)).toEqual([100, 90]);
    expect(o.ultimaConferencia).toEqual(dia(2));
    expect(o.preco).toBe(90);
    expect(o.selo).toBeDefined();
  });

  it("marca como indisponível a oferta que sumiu da coleta", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletorCom([oferta("a", 100), oferta("b", 50)]), repo, dia(1));
    const rel = await processarColeta(coletorCom([oferta("a", 100)]), repo, dia(2));
    expect(rel.indisponiveis).toBe(1);
    const b = (await repo.listarPorLoja("exemplo")).find((o) => o.idNaLoja === "b")!;
    expect(b.disponivel).toBe(false);
    // já indisponível: não conta de novo
    const rel3 = await processarColeta(coletorCom([oferta("a", 100)]), repo, dia(3));
    expect(rel3.indisponiveis).toBe(0);
  });

  it("oferta com disponivel:false vem salva como indisponível e conta em salvas", async () => {
    const repo = new RepositorioMemoria();
    const rel = await processarColeta(coletorCom([oferta("a", 100, { disponivel: false })]), repo, dia(1));
    expect(rel.salvas).toBe(1);
    expect(rel.indisponiveis).toBe(0);
    expect((await repo.listarPorLoja("exemplo"))[0]!.disponivel).toBe(false);
  });

  it("rejeita inválidas e continua salvando as válidas", async () => {
    const repo = new RepositorioMemoria();
    const rel = await processarColeta(
      coletorCom([oferta("a", 100), oferta("ruim", -5), oferta("c", 20)]),
      repo,
      dia(1),
    );
    expect(rel.salvas).toBe(2);
    expect(rel.rejeitadas).toHaveLength(1);
    expect(rel.rejeitadas[0]!.idNaLoja).toBe("ruim");
  });

  it("exceção em uma oferta vira rejeição sem abortar o lote", async () => {
    const repo = new RepositorioMemoria();
    const ruim = oferta("x", 10);
    Object.defineProperty(ruim, "preco", {
      get() {
        throw new Error("boom");
      },
    });
    const rel = await processarColeta(coletorCom([ruim, oferta("b", 10)]), repo, dia(1));
    expect(rel.salvas).toBe(1);
    expect(rel.rejeitadas).toEqual([{ idNaLoja: "x", motivo: "boom" }]);
  });

  it("coletar() que lança vira erro no relatório e não marca nada", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletorCom([oferta("a", 100)]), repo, dia(1));
    const falho: Coletor = {
      loja: "exemplo",
      coletar: async () => {
        throw new Error("fora do ar");
      },
    };
    const rel = await processarColeta(falho, repo, dia(2));
    expect(rel).toMatchObject({ salvas: 0, indisponiveis: 0, erro: "fora do ar" });
    expect((await repo.listarPorLoja("exemplo"))[0]!.disponivel).toBe(true);
  });

  it("aceita no máximo 2000 ofertas por loja por coleta; as excedentes são rejeitadas com motivo claro e não viram indisponíveis", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletorCom([oferta("extra-0", 50)]), repo, dia(1));
    const lote = Array.from({ length: 2000 }, (_, i) => oferta(`p${i}`, 10 + i));
    lote.push(oferta("extra-0", 50), oferta("extra-1", 60));
    const rel = await processarColeta(coletorCom(lote), repo, dia(2));
    expect(LIMITE_OFERTAS_POR_COLETA).toBe(2000);
    expect(rel.salvas).toBe(2000);
    expect(rel.rejeitadas).toEqual([
      { idNaLoja: "extra-0", motivo: "acima do limite de 2000 ofertas por coleta desta loja" },
      { idNaLoja: "extra-1", motivo: "acima do limite de 2000 ofertas por coleta desta loja" },
    ]);
    expect(rel.indisponiveis).toBe(0);
    const lista = await repo.listarPorLoja("exemplo");
    expect(lista.find((o) => o.idNaLoja === "extra-1")).toBeUndefined();
    expect(lista.find((o) => o.idNaLoja === "extra-0")!.disponivel).toBe(true);
  });
});
