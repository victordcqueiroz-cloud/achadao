import { describe, expect, it, vi } from "vitest";
import { validarOferta } from "@achadao/core";
import { ColetorShopee } from "../../src/shopee/coletor-shopee";
import { APP_ID, noCompleto, respostaJson, respostaOk, SEGREDO, type NoBruto } from "./fixtures";

const BUSCAS = [
  { categoria: "Games", palavra: "headset gamer", limite: 15 },
  { categoria: "Informática", palavra: "monitor", limite: 10 },
];

/** fetch falso que responde por palavra-chave da busca. */
function fetchPorPalavra(mapa: Record<string, NoBruto[]>) {
  return vi.fn<typeof fetch>(async (_url, init) => {
    const { variables } = JSON.parse(init?.body as string) as { variables: { keyword: string } };
    return respostaJson(respostaOk(mapa[variables.keyword] ?? []));
  });
}
const criar = (fetchFalso: typeof fetch, extra: Record<string, unknown> = {}) => {
  const log: string[] = [];
  const coletor = new ColetorShopee({
    appId: APP_ID,
    segredo: SEGREDO,
    buscas: BUSCAS,
    fetch: fetchFalso,
    esperar: async () => {},
    registrar: (m) => log.push(m),
    ...extra,
  });
  return { coletor, log };
};

describe("ColetorShopee", () => {
  it("implementa Coletor para a loja shopee", () => {
    expect(criar(fetchPorPalavra({})).coletor.loja).toBe("shopee");
  });

  it("converte o nó completo em OfertaColetada", async () => {
    const { coletor } = criar(fetchPorPalavra({ "headset gamer": [noCompleto("42")] }));
    const [o] = await coletor.coletar();
    expect(o).toEqual({
      loja: "shopee",
      idNaLoja: "shopee:555:42",
      titulo: "Headset Gamer 42",
      categoria: "Games",
      preco: 199.9,
      // 199,90 / (1 - 0,20) = 249,875 -> 249,88
      precoDe: 249.88,
      frete: null, // a API não informa: desconhecido, nunca "grátis"
      imagem: "https://down-br.img.susercontent.com/file/img-42",
      link: "https://s.shopee.com.br/aff42",
      disponivel: true,
      vendedorOficial: false,
    });
    expect(validarOferta(o!).ok).toBe(true);
  });

  it("sem os campos opcionais: grava a oferta com precoDe null", async () => {
    const no = noCompleto("43");
    delete no["priceDiscountRate"];
    delete no["sales"];
    delete no["ratingStar"];
    delete no["commissionRate"];
    const { coletor } = criar(fetchPorPalavra({ "headset gamer": [no] }));
    const [o] = await coletor.coletar();
    expect(o).toMatchObject({ idNaLoja: "shopee:555:43", precoDe: null, preco: 199.9 });
    expect(validarOferta(o!).ok).toBe(true);
  });

  it.each([0, -5, null, "0", "abc", 100, 150])("priceDiscountRate %j não gera precoDe", async (taxa) => {
    const { coletor } = criar(fetchPorPalavra({ "headset gamer": [noCompleto("44", { priceDiscountRate: taxa })] }));
    const [o] = await coletor.coletar();
    expect(o!.precoDe).toBeNull();
  });

  it("aceita preço e taxa como número ou texto", async () => {
    const no = noCompleto("45", { priceMin: 80, priceDiscountRate: "50" });
    const { coletor } = criar(fetchPorPalavra({ "headset gamer": [no] }));
    const [o] = await coletor.coletar();
    expect(o).toMatchObject({ preco: 80, precoDe: 160 });
  });

  it("descarta e registra oferta com link fora dos domínios permitidos (sem imprimir o link)", async () => {
    const ruim = noCompleto("50", { offerLink: "https://shopee.com.br.golpe.com/x?token=abc" });
    const http = noCompleto("51", { offerLink: "http://s.shopee.com.br/x" });
    const bom = noCompleto("52");
    const { coletor, log } = criar(fetchPorPalavra({ "headset gamer": [ruim, http, bom] }));
    const ofertas = await coletor.coletar();
    expect(ofertas.map((o) => o.idNaLoja)).toEqual(["shopee:555:52"]);
    const texto = log.join("\n");
    expect(texto).toContain("50");
    expect(texto).toContain("51");
    expect(texto).not.toContain("golpe.com");
    expect(texto).not.toContain("token=abc");
  });

  it("descarta peça de reposição, adesivo e apostila e registra o motivo", async () => {
    const peca = { ...noCompleto("50"), productName: "Botão Air Fryer Mondial Afn-40 Reposição" };
    const { coletor, log } = criar(fetchPorPalavra({ "headset gamer": [peca, noCompleto("51")] }));
    const ofertas = await coletor.coletar();
    expect(ofertas.map((o) => o.idNaLoja)).toEqual(["shopee:555:51"]);
    expect(log.some((m) => m.includes("fora do perfil"))).toBe(true);
  });

  it("aceita o encurtador shope.ee", async () => {
    const { coletor } = criar(fetchPorPalavra({ "headset gamer": [noCompleto("53", { offerLink: "https://shope.ee/abc" })] }));
    expect(await coletor.coletar()).toHaveLength(1);
  });

  it.each([
    ["sem itemId", { itemId: undefined }],
    ["sem shopId", { shopId: undefined }],
    ["sem preço", { priceMin: undefined }],
    ["preço zero", { priceMin: "0" }],
    ["preço negativo", { priceMin: "-3" }],
    ["sem título", { productName: "" }],
    ["sem link", { offerLink: undefined }],
  ])("descarta nó malformado (%s) sem derrubar a coleta", async (_nome, extra) => {
    const { coletor, log } = criar(fetchPorPalavra({ "headset gamer": [noCompleto("60", extra as NoBruto), noCompleto("61")] }));
    const ofertas = await coletor.coletar();
    expect(ofertas.map((o) => o.idNaLoja)).toEqual(["shopee:555:61"]);
    expect(log.length).toBeGreaterThan(0);
  });

  it("o mesmo item vindo de buscas diferentes é gravado uma vez, na primeira categoria", async () => {
    const compartilhado = noCompleto("70");
    const { coletor } = criar(
      fetchPorPalavra({ "headset gamer": [compartilhado, noCompleto("71")], monitor: [compartilhado, noCompleto("72")] }),
    );
    const ofertas = await coletor.coletar();
    expect(ofertas.map((o) => [o.idNaLoja, o.categoria])).toEqual([
      ["shopee:555:70", "Games"],
      ["shopee:555:71", "Games"],
      ["shopee:555:72", "Informática"],
    ]);
  });

  it("roda uma consulta por busca, em sequência e com o limite da busca", async () => {
    let emAndamento = 0;
    let maximo = 0;
    const corpos: { keyword: string; limit: number }[] = [];
    const fetchFalso = vi.fn<typeof fetch>(async (_u, init) => {
      emAndamento++;
      maximo = Math.max(maximo, emAndamento);
      await new Promise((r) => setTimeout(r, 5));
      corpos.push((JSON.parse(init?.body as string) as { variables: { keyword: string; limit: number } }).variables);
      emAndamento--;
      return respostaJson(respostaOk([]));
    });
    await criar(fetchFalso).coletor.coletar();
    expect(maximo).toBe(1);
    expect(corpos).toEqual([
      expect.objectContaining({ keyword: "headset gamer", limit: 15 }),
      expect.objectContaining({ keyword: "monitor", limit: 10 }),
    ]);
  });

  it("todas as buscas falhando derruba a coleta com a mensagem da API", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson({ errors: [{ message: "limite excedido" }] }));
    const { coletor } = criar(fetchFalso);
    await expect(coletor.coletar()).rejects.toThrow(/limite excedido/);
  });

  it("registra só contagens por busca", async () => {
    const { coletor, log } = criar(fetchPorPalavra({ "headset gamer": [noCompleto("80"), noCompleto("81")] }));
    await coletor.coletar();
    expect(log.some((l) => /2/.test(l) && l.includes("shopee"))).toBe(true);
  });

  it("o segredo não aparece no log nem nas ofertas coletadas", async () => {
    const { coletor, log } = criar(fetchPorPalavra({ "headset gamer": [noCompleto("90")] }));
    const ofertas = await coletor.coletar();
    expect(JSON.stringify(ofertas)).not.toContain(SEGREDO);
    expect(log.join("\n")).not.toContain(SEGREDO);
  });

  it("o segredo não aparece no erro quando a coleta falha", async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respostaJson({ errors: [{ message: `chave ${SEGREDO} recusada` }] }));
    const { coletor, log } = criar(fetchFalso);
    const erro = (await coletor.coletar().catch((e: unknown) => e)) as Error;
    expect(`${erro.message}${erro.stack}${log.join("\n")}`).not.toContain(SEGREDO);
  });
});
