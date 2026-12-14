import { describe, expect, it, vi } from "vitest";
import { assinar } from "../../src/shopee/assinatura";
import { buscarOfertas, URL_API } from "../../src/shopee/cliente";
import { APP_ID, noCompleto, respostaJson, respostaOk, SEGREDO } from "./fixtures";

const AGORA_MS = 1_700_000_000_500;
const base = (fetchFalso: typeof fetch, extra: Record<string, unknown> = {}) => ({
  appId: APP_ID,
  segredo: SEGREDO,
  palavra: "headset gamer",
  limite: 15,
  fetch: fetchFalso,
  agora: () => AGORA_MS,
  esperar: async () => {},
  ...extra,
});

describe("buscarOfertas", () => {
  it("faz POST no endpoint do Brasil com a assinatura do corpo exatamente como enviado", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson(respostaOk([noCompleto("1")])));
    const nos = await buscarOfertas(base(fetchFalso));
    expect(nos).toHaveLength(1);
    const [url, init] = fetchFalso.mock.calls[0]!;
    expect(url).toBe(URL_API);
    expect(URL_API).toBe("https://open-api.affiliate.shopee.com.br/graphql");
    expect(init?.method).toBe("POST");
    const corpo = init?.body as string;
    const headers = init?.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    const assinatura = assinar(APP_ID, 1_700_000_000, corpo, SEGREDO);
    expect(headers["Authorization"]).toBe(`SHA256 Credential=${APP_ID}, Timestamp=1700000000, Signature=${assinatura}`);
    const json = JSON.parse(corpo) as { query: string; variables: Record<string, unknown> };
    expect(json.query).toContain("productOfferV2");
    expect(json.variables).toMatchObject({ keyword: "headset gamer", limit: 15, page: 1 });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("devolve os nós como vieram", async () => {
    const no = noCompleto("7");
    const nos = await buscarOfertas(base(async () => respostaJson(respostaOk([no]))));
    expect(nos).toEqual([no]);
  });

  it("tenta de novo em 5xx e tem sucesso, com espera crescente e novo timestamp", async () => {
    const esperas: number[] = [];
    let tempo = AGORA_MS;
    const respostas = [respostaJson({}, 503), respostaJson({}, 500), respostaJson(respostaOk([noCompleto("1")]))];
    const fetchFalso = vi.fn<typeof fetch>(async () => respostas.shift()!);
    const nos = await buscarOfertas(
      base(fetchFalso, {
        agora: () => tempo,
        esperar: async (ms: number) => {
          esperas.push(ms);
          tempo += ms;
        },
      }),
    );
    expect(nos).toHaveLength(1);
    expect(fetchFalso).toHaveBeenCalledTimes(3);
    expect(esperas).toHaveLength(2);
    expect(esperas[1]!).toBeGreaterThan(esperas[0]!);
  });

  it("tenta de novo em erro de rede", async () => {
    let n = 0;
    const fetchFalso = vi.fn<typeof fetch>(async () => {
      if (n++ === 0) throw new TypeError("fetch failed");
      return respostaJson(respostaOk([]));
    });
    expect(await buscarOfertas(base(fetchFalso))).toEqual([]);
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it("desiste depois de 2 novas tentativas (3 chamadas no total)", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson({}, 502));
    await expect(buscarOfertas(base(fetchFalso))).rejects.toThrow(/502/);
    expect(fetchFalso).toHaveBeenCalledTimes(3);
  });

  it.each([400, 401, 403, 404, 429])("não tenta de novo em %i", async (status) => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson({ erro: "x" }, status));
    await expect(buscarOfertas(base(fetchFalso))).rejects.toThrow(String(status));
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("erro GraphQL (errors[]) vira exceção com a mensagem, sem tentar de novo", async () => {
    const corpo = { errors: [{ message: "Invalid signature", extensions: { code: 10020 } }] };
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson(corpo));
    await expect(buscarOfertas(base(fetchFalso, { incluirOpcionais: false }))).rejects.toThrow(/Invalid signature/);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('"System Error" (10000) é passageiro: espera mais e tenta de novo até dar certo', async () => {
    const erro = () => respostaJson({ errors: [{ message: "error [10000]: System Error" }] });
    const respostas = [erro(), erro(), respostaJson(respostaOk([noCompleto("1")]))];
    const fetchFalso = vi.fn<typeof fetch>(async () => respostas.shift()!);
    const esperas: number[] = [];
    const nos = await buscarOfertas(base(fetchFalso, { esperar: async (ms: number) => void esperas.push(ms) }));
    expect(nos).toHaveLength(1);
    expect(fetchFalso).toHaveBeenCalledTimes(3);
    expect(esperas).toEqual([3000, 6000]);
  });

  it('"System Error" que não passa: desiste depois de 3 tentativas e mantém a mensagem', async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson({ errors: [{ message: "error [10000]: System Error" }] }));
    await expect(buscarOfertas(base(fetchFalso))).rejects.toThrow(/System Error/);
    expect(fetchFalso).toHaveBeenCalledTimes(3);
  });

  it("erro GraphQL com campos opcionais: tenta uma vez sem eles e usa o resultado", async () => {
    const respostas = [
      respostaJson({ errors: [{ message: 'Cannot query field "ratingStar"' }] }),
      respostaJson(respostaOk([noCompleto("1")])),
    ];
    const fetchFalso = vi.fn<typeof fetch>(async () => respostas.shift()!);
    const nos = await buscarOfertas(base(fetchFalso));
    expect(nos).toHaveLength(1);
    const [primeira, segunda] = fetchFalso.mock.calls.map((c) => (JSON.parse(c[1]?.body as string) as { query: string }).query);
    expect(primeira).toContain("priceDiscountRate");
    expect(segunda).not.toContain("priceDiscountRate");
    expect(segunda).toContain("offerLink");
  });

  it("o segredo e a assinatura nunca aparecem nas mensagens de erro", async () => {
    const corpoAssinado = (init: RequestInit | undefined) => {
      const h = init?.headers as Record<string, string>;
      return /Signature=([0-9a-f]+)/.exec(h["Authorization"]!)![1]!;
    };
    // a API devolve (por defeito) o segredo e a assinatura na própria mensagem de erro
    let assinatura = "";
    const fetchEco = vi.fn<typeof fetch>(async (_u, init) => {
      assinatura = corpoAssinado(init);
      return respostaJson({ errors: [{ message: `bad key ${SEGREDO} sig ${assinatura}` }] });
    });
    const erro = await buscarOfertas(base(fetchEco, { incluirOpcionais: false })).catch((e: unknown) => e as Error);
    expect(erro).toBeInstanceOf(Error);
    const texto = `${(erro as Error).message}\n${(erro as Error).stack ?? ""}\n${JSON.stringify(erro)}`;
    expect(texto).not.toContain(SEGREDO);
    expect(texto).not.toContain(assinatura);

    // erro de rede que cita o segredo
    const fetchRede = vi.fn<typeof fetch>(async () => {
      throw new Error(`connect ECONNRESET ${SEGREDO}`);
    });
    const erro2 = (await buscarOfertas(base(fetchRede)).catch((e: unknown) => e)) as Error;
    expect(`${erro2.message}${erro2.stack}`).not.toContain(SEGREDO);
    expect(erro2.cause).toBeUndefined();
  });

  it("não inclui o corpo da resposta HTTP de erro na mensagem", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => new Response(`<html>${SEGREDO} detalhe interno</html>`, { status: 403 }));
    const erro = (await buscarOfertas(base(fetchFalso)).catch((e: unknown) => e)) as Error;
    expect(erro.message).not.toContain("detalhe interno");
    expect(erro.message).not.toContain(SEGREDO);
  });

  it.each([
    ["JSON inválido", () => new Response("não é json", { status: 200 })],
    ["sem data", () => respostaJson({})],
    ["nodes não é lista", () => respostaJson({ data: { productOfferV2: { nodes: "x" } } })],
  ])("resposta fora do formato (%s) vira exceção", async (_nome, fazer) => {
    await expect(buscarOfertas(base(async () => fazer()))).rejects.toThrow(/resposta/i);
  });

  it("usa timeout de 15 s por padrão", async () => {
    const espiao = vi.spyOn(AbortSignal, "timeout");
    await buscarOfertas(base(async () => respostaJson(respostaOk([]))));
    expect(espiao).toHaveBeenCalledWith(15_000);
    espiao.mockRestore();
  });
});
