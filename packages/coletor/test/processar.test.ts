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
  ausenciaEsgota: true,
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
      ausenciaEsgota: true,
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

describe("processarColeta: coletor em que a ausência não esgota (busca por palavra-chave)", () => {
  const shopee = (id: string, preco = 100, extra: Partial<OfertaColetada> = {}) =>
    oferta(id, preco, { loja: "shopee", link: `https://s.shopee.com.br/${id}`, ...extra });
  const coletor = (
    ofertas: OfertaColetada[],
    reconferir?: Coletor["reconferir"],
  ): Coletor => ({ loja: "shopee", ausenciaEsgota: false, coletar: async () => ofertas, ...(reconferir ? { reconferir } : {}) });

  it("oferta que não apareceu na busca NÃO é marcada indisponível", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletor([shopee("a"), shopee("b")]), repo, dia(1));
    const rel = await processarColeta(coletor([shopee("a")]), repo, dia(2));
    expect(rel.indisponiveis).toBe(0);
    const b = (await repo.listarPorLoja("shopee")).find((o) => o.idNaLoja === "b")!;
    expect(b.disponivel).toBe(true);
    expect(b.ultimaConferencia).toEqual(dia(1)); // não finge conferência
  });

  it("reconferir: ausente confirmada vira indisponível; encontrada é atualizada; as demais ficam como estão", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletor([shopee("a"), shopee("b"), shopee("c")]), repo, dia(1));
    let recebidos: string[] = [];
    const rel = await processarColeta(
      coletor([], async (ids) => {
        recebidos = ids;
        return { encontradas: [shopee("b", 80)], ausentes: ["a"] };
      }),
      repo,
      dia(2),
    );
    expect(recebidos.sort()).toEqual(["a", "b", "c"]);
    const por = new Map((await repo.listarPorLoja("shopee")).map((o) => [o.idNaLoja, o]));
    expect(por.get("a")!.disponivel).toBe(false);
    expect(por.get("b")).toMatchObject({ disponivel: true, preco: 80 });
    expect(por.get("c")!.disponivel).toBe(true);
    expect(rel).toMatchObject({ indisponiveis: 1, salvas: 1, erro: null });
  });

  it("reconferir que falha não derruba a coleta nem marca nada", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletor([shopee("a")]), repo, dia(1));
    const rel = await processarColeta(coletor([], async () => { throw new Error("rede"); }), repo, dia(2));
    expect(rel.indisponiveis).toBe(0);
    expect((await repo.listarPorLoja("shopee"))[0]!.disponivel).toBe(true);
  });

  it("mantém a categoria já gravada (a oferta não troca de categoria entre coletas)", async () => {
    const repo = new RepositorioMemoria();
    await processarColeta(coletor([shopee("a", 100, { categoria: "Games" })]), repo, dia(1));
    await processarColeta(coletor([shopee("a", 100, { categoria: "Informática" })]), repo, dia(2));
    expect((await repo.listarPorLoja("shopee"))[0]!.categoria).toBe("Games");
  });
});

describe("gravação em paralelo", () => {
  it("emParalelo respeita o limite e mantém a ordem dentro da mesma chave", async () => {
    const { emParalelo } = await import("../src/processar");
    let agora = 0;
    let maximo = 0;
    const feitos: string[] = [];
    const itens = ["a1", "b1", "a2", "c1", "d1", "a3", "e1", "f1"];
    await emParalelo(itens, (x) => x[0]!, 3, async (x) => {
      agora++;
      maximo = Math.max(maximo, agora);
      await new Promise((r) => setTimeout(r, 5));
      feitos.push(x);
      agora--;
    });
    expect(maximo).toBeLessThanOrEqual(3);
    expect(maximo).toBeGreaterThan(1);
    expect(feitos.filter((x) => x.startsWith("a"))).toEqual(["a1", "a2", "a3"]);
    expect([...feitos].sort()).toEqual([...itens].sort());
  });

  it("grava muitas ofertas sem perder nenhuma e conta todas", async () => {
    const repo = new RepositorioMemoria();
    const lote = Array.from({ length: 40 }, (_, i) => oferta(`p${i}`, 10 + i));
    const rel = await processarColeta(coletorCom(lote), repo, dia(1));
    expect(rel.salvas).toBe(40);
    expect(await repo.listarPorLoja("exemplo")).toHaveLength(40);
  });
});
