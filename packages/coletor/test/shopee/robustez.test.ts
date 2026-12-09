import { describe, expect, it, vi } from "vitest";
import { ColetorShopee } from "../../src/shopee/coletor-shopee";
import { buscarOfertas } from "../../src/shopee/cliente";
import { APP_ID, noCompleto, respostaJson, respostaOk, SEGREDO, type NoBruto } from "./fixtures";

const BUSCAS = [
  { categoria: "Games", palavra: "a", limite: 5 },
  { categoria: "Casa", palavra: "b", limite: 5 },
  { categoria: "Moda", palavra: "c", limite: 5 },
];
const palavraDe = (init: RequestInit | undefined) =>
  (JSON.parse(init?.body as string) as { variables: { keyword?: string; itemId?: unknown } }).variables;
const criar = (fetchFalso: typeof fetch, extra: Record<string, unknown> = {}) => {
  const log: string[] = [];
  const coletor = new ColetorShopee({
    appId: APP_ID, segredo: SEGREDO, buscas: BUSCAS, fetch: fetchFalso, esperar: async () => {},
    registrar: (m) => log.push(m), ...extra,
  });
  return { coletor, log };
};

describe("ColetorShopee: falhas por busca (I2)", () => {
  it("a busca que falha não derruba as outras; a coleta fica incompleta e sem reconferência", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async (_u, init) => {
      const { keyword } = palavraDe(init);
      if (keyword === "b") return respostaJson({}, 429);
      return respostaJson(respostaOk([noCompleto(keyword === "a" ? "1" : "3")]));
    });
    const { coletor, log } = criar(fetchFalso);
    const ofertas = await coletor.coletar();
    expect(ofertas.map((o) => o.idNaLoja)).toEqual(["shopee:555:1", "shopee:555:3"]);
    expect(coletor.incompleta).toBe(true);
    expect(log.join("\n")).toMatch(/incompleta/i);
    expect(log.join("\n")).not.toContain(SEGREDO);
    const antes = fetchFalso.mock.calls.length;
    expect(await coletor.reconferir(["shopee:555:9"])).toEqual({ encontradas: [], ausentes: [] });
    expect(fetchFalso.mock.calls.length).toBe(antes); // nem consulta
  });

  it("só falha (exceção) se todas as buscas falharem", async () => {
    const { coletor } = criar(async () => respostaJson({}, 429));
    await expect(coletor.coletar()).rejects.toThrow(/429/);
  });

  it.each([
    ["HTTP 401", () => respostaJson({}, 401)],
    ["HTTP 403", () => respostaJson({}, 403)],
    ["erro de assinatura", () => respostaJson({ errors: [{ message: "Invalid Signature" }] })],
  ])("para cedo em %s (não gasta as outras buscas)", async (_n, resposta) => {
    const fetchFalso = vi.fn<typeof fetch>(async () => resposta());
    const { coletor } = criar(fetchFalso, { incluirOpcionais: false });
    await expect(coletor.coletar()).rejects.toThrow();
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("respeita o orçamento total de tempo: para, fica incompleta e mantém o que já coletou", async () => {
    let agora = 0;
    const fetchFalso = vi.fn<typeof fetch>(async (_u, init) => {
      agora += 4 * 60_000;
      return respostaJson(respostaOk([noCompleto(palavraDe(init).keyword === "a" ? "1" : "2")]));
    });
    const { coletor } = criar(fetchFalso, { agora: () => agora, orcamentoMs: 6 * 60_000 });
    const ofertas = await coletor.coletar();
    expect(fetchFalso).toHaveBeenCalledTimes(2);
    expect(ofertas).toHaveLength(2);
    expect(coletor.incompleta).toBe(true);
  });

  it("o orçamento padrão é bem menor que os 15 min do job", async () => {
    const { ORCAMENTO_PADRAO_MS } = await import("../../src/shopee/coletor-shopee");
    expect(ORCAMENTO_PADRAO_MS).toBeLessThanOrEqual(8 * 60_000);
  });
});

describe("ColetorShopee: ausência não esgota (C2)", () => {
  it("declara ausenciaEsgota false", () => {
    expect(criar(async () => respostaJson(respostaOk([]))).coletor.ausenciaEsgota).toBe(false);
  });

  /** Coleta uma rodada em que o item 1 veio (controle positivo) e depois reconfere. */
  const comControle = async (responder: (itemId: string) => Response | Promise<Response>, buscas = BUSCAS.slice(0, 1)) => {
    const fetchFalso = vi.fn<typeof fetch>(async (_u, init) => {
      const v = palavraDe(init);
      if (v.keyword !== undefined) return respostaJson(respostaOk([noCompleto("1")]));
      return responder(String(v.itemId));
    });
    const { coletor, log } = criar(fetchFalso, { buscas });
    await coletor.coletar();
    fetchFalso.mockClear();
    return { coletor, fetchFalso, log };
  };
  const vazio = () => respostaJson(respostaOk([]));

  it("reconferir consulta por itemId: lista vazia = ausente; nó = encontrada", async () => {
    const { coletor } = await comControle((id) =>
      respostaJson(respostaOk(id === "1" || id === "11" ? [noCompleto(id, { priceMin: "50.00", priceDiscountRate: 0 })] : [])),
    );
    const r = await coletor.reconferir(["shopee:555:11", "shopee:555:12"]);
    expect(r.encontradas.map((o) => [o.idNaLoja, o.preco])).toEqual([["shopee:555:11", 50]]);
    expect(r.ausentes).toEqual(["shopee:555:12"]);
  });

  it("controle positivo: item desta rodada vem vazio, aborta e não marca nada", async () => {
    const { coletor, fetchFalso } = await comControle(vazio);
    const r = await coletor.reconferir(["shopee:555:11", "shopee:555:12"]);
    expect(r).toEqual({ encontradas: [], ausentes: [] });
    expect(fetchFalso).toHaveBeenCalledTimes(1); // só o controle
  });

  it("sem item desta rodada para servir de controle, não reconfere", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson(respostaOk([])));
    const { coletor } = criar(fetchFalso);
    await coletor.coletar();
    fetchFalso.mockClear();
    expect(await coletor.reconferir(["shopee:555:11"])).toEqual({ encontradas: [], ausentes: [] });
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("disjuntor: 5 conferências seguidas vazias não marcam nada", async () => {
    const { coletor, fetchFalso } = await comControle((id) => (id === "1" ? respostaJson(respostaOk([noCompleto("1")])) : vazio()));
    const ids = Array.from({ length: 30 }, (_, i) => `shopee:555:${100 + i}`);
    const r = await coletor.reconferir(ids);
    expect(r).toEqual({ encontradas: [], ausentes: [] });
    expect(fetchFalso.mock.calls.length).toBe(1 + 5); // controle + 5, e para
  });

  it("4 ausentes e nenhuma encontrada ainda são aceitos (abaixo do disjuntor)", async () => {
    const { coletor } = await comControle((id) => (id === "1" ? respostaJson(respostaOk([noCompleto("1")])) : vazio()));
    const r = await coletor.reconferir(["shopee:555:21", "shopee:555:22", "shopee:555:23", "shopee:555:24"]);
    expect(r.ausentes).toHaveLength(4);
  });

  it("com ao menos uma encontrada, o disjuntor não dispara", async () => {
    const { coletor } = await comControle((id) => respostaJson(respostaOk(id === "1" || id === "100" ? [noCompleto(id)] : [])));
    const ids = Array.from({ length: 8 }, (_, i) => `shopee:555:${100 + i}`);
    const r = await coletor.reconferir(ids);
    expect(r.encontradas).toHaveLength(1);
    expect(r.ausentes).toHaveLength(7);
  });

  it("erro GraphQL de schema interrompe a reconferência na primeira vez", async () => {
    const { coletor, fetchFalso } = await comControle((id) =>
      id === "1" ? respostaJson(respostaOk([noCompleto("1")])) : respostaJson({ errors: [{ message: 'Unknown type "Int64"' }] }),
    );
    const r = await coletor.reconferir(["shopee:555:11", "shopee:555:12", "shopee:555:13"]);
    expect(r).toEqual({ encontradas: [], ausentes: [] });
    expect(fetchFalso).toHaveBeenCalledTimes(2); // controle + a que falhou
  });

  it("erro de rede em uma consulta não conta como ausência e a reconferência segue", async () => {
    const { coletor } = await comControle((id) => (id === "1" ? respostaJson(respostaOk([noCompleto("1")])) : id === "11" ? respostaJson({}, 500) : vazio()));
    const r = await coletor.reconferir(["shopee:555:11", "shopee:555:12"]);
    expect(r.ausentes).toEqual(["shopee:555:12"]);
  });

  it("reconferência tem teto por execução", async () => {
    const { coletor, fetchFalso } = await comControle((id) => respostaJson(respostaOk(id === "1" || Number(id) % 2 === 0 ? [noCompleto(id)] : [])));
    const ids = Array.from({ length: 200 }, (_, i) => `shopee:555:${i + 2}`);
    await coletor.reconferir(ids);
    expect(fetchFalso.mock.calls.length).toBeLessThanOrEqual(50);
  });

  it("id fora do formato é ignorado", async () => {
    const { coletor, fetchFalso } = await comControle((id) => respostaJson(respostaOk([noCompleto(id)])));
    const r = await coletor.reconferir(["lixo"]);
    expect(r).toEqual({ encontradas: [], ausentes: [] });
    expect(fetchFalso).toHaveBeenCalledTimes(1); // só o controle
  });
});

describe("cliente: fallback dos campos opcionais", () => {
  const base = (fetchFalso: typeof fetch, extra: Record<string, unknown> = {}) => ({
    appId: APP_ID, segredo: SEGREDO, palavra: "x", limite: 5, fetch: fetchFalso, esperar: async () => {}, ...extra,
  });

  it("só cai no fallback com erro de campo inexistente (não com qualquer erro GraphQL)", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson({ errors: [{ message: "rate limit exceeded" }] }));
    await expect(buscarOfertas(base(fetchFalso))).rejects.toThrow(/rate limit/);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("lembra a rejeição: as próximas buscas já vão sem os campos opcionais", async () => {
    const estado = { semOpcionais: false };
    const respostas = [
      respostaJson({ errors: [{ message: 'Cannot query field "ratingStar" on type "Offer"' }] }),
      respostaJson(respostaOk([])),
      respostaJson(respostaOk([])),
    ];
    const fetchFalso = vi.fn<typeof fetch>(async () => respostas.shift()!);
    await buscarOfertas(base(fetchFalso, { estado }));
    await buscarOfertas(base(fetchFalso, { estado }));
    expect(fetchFalso).toHaveBeenCalledTimes(3);
    const q = (i: number) => (JSON.parse(fetchFalso.mock.calls[i]![1]?.body as string) as { query: string }).query;
    expect(q(0)).toContain("ratingStar");
    expect(q(2)).not.toContain("ratingStar");
  });

  it("consulta por itemId usa a variável itemId e não keyword", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson(respostaOk([])));
    await buscarOfertas(base(fetchFalso, { palavra: undefined, itemId: "42" }));
    const corpo = JSON.parse(fetchFalso.mock.calls[0]![1]?.body as string) as { variables: Record<string, unknown>; query: string };
    expect(corpo.variables["itemId"]).toBe(42);
    expect(corpo.variables).not.toHaveProperty("keyword");
    expect(corpo.query).toContain("itemId");
  });
});
