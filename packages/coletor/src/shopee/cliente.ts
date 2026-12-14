import { montarAutorizacao } from "./assinatura";

export const URL_API = "https://open-api.affiliate.shopee.com.br/graphql";

const TIMEOUT_MS = 15_000;
const NOVAS_TENTATIVAS = 2;
const ESPERA_BASE_MS = 1_000;
/** "System Error" (10000) da Shopee costuma ser passageiro: espera 3 s e 6 s antes de desistir. */
const ESPERA_ERRO_SISTEMA_MS = 3_000;
const TENTATIVAS_ERRO_SISTEMA = 3;
const MENSAGEM_ERRO_SISTEMA = /\[10000\]|system error/i;
const MENSAGEM_MAX = 200;

/** Nó de `productOfferV2`. Preços e ids podem vir como texto ou número; os campos opcionais podem faltar. */
export type NoOferta = {
  itemId?: string | number;
  productName?: string;
  priceMin?: string | number;
  priceMax?: string | number;
  imageUrl?: string;
  productLink?: string;
  offerLink?: string;
  shopId?: string | number;
  shopName?: string;
  commissionRate?: string | number;
  priceDiscountRate?: string | number | null;
  sales?: string | number | null;
  ratingStar?: string | number | null;
};

export type ParamsBusca = {
  appId: string;
  segredo: string;
  /** Busca por palavra-chave (use `palavra` ou `itemId`). */
  palavra?: string;
  /** Conferência de um item específico. */
  itemId?: string;
  limite: number;
  pagina?: number;
  /** Pede também priceDiscountRate/sales/ratingStar (opcionais; se a API recusar, tenta de novo sem eles). */
  incluirOpcionais?: boolean;
  /** Compartilhado entre chamadas: depois da primeira rejeição dos campos opcionais, as próximas já vão sem eles. */
  estado?: { semOpcionais: boolean };
  // Injetáveis, para testar sem rede e sem esperar de verdade.
  fetch?: typeof fetch;
  agora?: () => number;
  esperar?: (ms: number) => Promise<void>;
  timeoutMs?: number;
};

const CAMPOS_BASE = "itemId productName priceMin priceMax imageUrl productLink offerLink shopId shopName commissionRate";
const CAMPOS_OPCIONAIS = "priceDiscountRate sales ratingStar";

function consulta(incluirOpcionais: boolean, porItem: boolean): string {
  const campos = incluirOpcionais ? `${CAMPOS_BASE} ${CAMPOS_OPCIONAIS}` : CAMPOS_BASE;
  const [declaracao, argumentos] = porItem
    ? ["$itemId: Int64, $page: Int, $limit: Int", "itemId: $itemId, page: $page, limit: $limit"]
    : ["$keyword: String, $page: Int, $limit: Int", "keyword: $keyword, page: $page, limit: $limit"];
  return (
    `query Ofertas(${declaracao}) { ` +
    `productOfferV2(${argumentos}) { ` +
    `nodes { ${campos} } pageInfo { page limit hasNextPage } } }`
  );
}

const esperarDeVerdade = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Erro sem causa encadeada e sem o segredo nem a assinatura em lugar nenhum (mensagem ou stack). */
function erroSeguro(mensagem: string, segredos: string[], fatal: boolean, graphql: boolean): ErroShopee {
  let texto = mensagem;
  for (const s of segredos) if (s !== "") texto = texto.split(s).join("[oculto]");
  const e = new ErroShopee(texto.slice(0, MENSAGEM_MAX * 3), fatal, graphql);
  e.stack = `Error: ${e.message}`;
  return e;
}

/** `fatal`: credencial ou assinatura recusada; insistir nas outras buscas só gasta tentativas. */
export class ErroShopee extends Error {
  constructor(
    mensagem: string,
    readonly fatal = false,
    /** Erro GraphQL (errors[]) devolvido pela API: em geral, schema ou argumento que ela não aceita. */
    readonly graphql = false,
  ) {
    super(mensagem);
  }
}
class ErroDefinitivo extends ErroShopee {}
class ErroGraphql extends ErroShopee {}

const MENSAGEM_DE_AUTENTICACAO = /signature|assinatura|credential|unauthori[sz]ed|forbidden|invalid (app|key|token)|permission|access denied/i;
const MENSAGEM_DE_CAMPO_INEXISTENTE = /cannot query field|unknown field|field .{0,60}(is not defined|does not exist|doesn't exist)|unknown argument/i;

/** Uma tentativa HTTP. Lança `ErroDefinitivo` (não repetir) ou outro erro (repetível: 5xx e rede). */
async function postar(p: ParamsBusca, corpo: string): Promise<unknown> {
  const agora = p.agora ?? Date.now;
  const timestamp = Math.floor(agora() / 1000);
  const resposta = await (p.fetch ?? fetch)(URL_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: montarAutorizacao(p.appId, timestamp, corpo, p.segredo),
    },
    body: corpo,
    signal: AbortSignal.timeout(p.timeoutMs ?? TIMEOUT_MS),
  });
  if (resposta.status >= 500) throw new Error(`Shopee respondeu HTTP ${resposta.status}`);
  if (!resposta.ok) throw new ErroDefinitivo(`Shopee respondeu HTTP ${resposta.status}`, resposta.status === 401 || resposta.status === 403); // corpo nunca é lido nem repetido
  try {
    return (await resposta.json()) as unknown;
  } catch {
    throw new ErroDefinitivo("resposta da Shopee não é JSON válido");
  }
}

async function comNovasTentativas(p: ParamsBusca, corpo: string): Promise<unknown> {
  const esperar = p.esperar ?? esperarDeVerdade;
  for (let tentativa = 0; ; tentativa++) {
    try {
      return await postar(p, corpo);
    } catch (e) {
      if (e instanceof ErroDefinitivo || tentativa >= NOVAS_TENTATIVAS) throw e;
      await esperar(ESPERA_BASE_MS * 2 ** tentativa); // 1 s, 2 s
    }
  }
}

/** Consulta completa (HTTP + leitura dos nós). Só o "System Error" da Shopee é repetido; os demais erros GraphQL não. */
async function consultarNos(p: ParamsBusca, corpo: string): Promise<NoOferta[]> {
  const esperar = p.esperar ?? esperarDeVerdade;
  for (let tentativa = 1; ; tentativa++) {
    try {
      return extrairNos(await comNovasTentativas(p, corpo));
    } catch (e) {
      const passageiro = e instanceof ErroGraphql && !e.fatal && MENSAGEM_ERRO_SISTEMA.test(e.message);
      if (!passageiro || tentativa >= TENTATIVAS_ERRO_SISTEMA) throw e;
      await esperar(ESPERA_ERRO_SISTEMA_MS * 2 ** (tentativa - 1)); // 3 s, 6 s
    }
  }
}

function extrairNos(json: unknown): NoOferta[] {
  const raiz = (json ?? {}) as { errors?: unknown; data?: { productOfferV2?: { nodes?: unknown } } };
  if (Array.isArray(raiz.errors) && raiz.errors.length > 0) {
    const mensagens = raiz.errors
      .slice(0, 3)
      .map((e) => String((e as { message?: unknown } | null)?.message ?? "erro sem mensagem").slice(0, MENSAGEM_MAX));
    const junto = mensagens.join("; ");
    throw new ErroGraphql(`erro GraphQL da Shopee: ${junto}`, MENSAGEM_DE_AUTENTICACAO.test(junto), true);
  }
  const nos = raiz.data?.productOfferV2?.nodes;
  if (!Array.isArray(nos)) throw new ErroDefinitivo("resposta da Shopee fora do formato esperado (sem productOfferV2.nodes)");
  return nos as NoOferta[];
}

/** Uma consulta `productOfferV2` (por palavra-chave ou por itemId). Devolve os nós como vieram; a conversão fica no coletor. */
export async function buscarOfertas(p: ParamsBusca): Promise<NoOferta[]> {
  const porItem = p.itemId !== undefined;
  const montar = (opcionais: boolean) =>
    JSON.stringify({
      query: consulta(opcionais, porItem),
      variables: porItem
        ? { itemId: Number(p.itemId), page: p.pagina ?? 1, limit: p.limite }
        : { keyword: p.palavra ?? "", page: p.pagina ?? 1, limit: p.limite },
    });
  const estado = p.estado ?? { semOpcionais: false };
  try {
    const opcionais = (p.incluirOpcionais ?? true) && !estado.semOpcionais;
    try {
      return await consultarNos(p, montar(opcionais));
    } catch (e) {
      // Os campos opcionais são palpite sobre o schema: só uma recusa de campo inexistente justifica tentar sem eles.
      if (!(e instanceof ErroGraphql) || !opcionais || !MENSAGEM_DE_CAMPO_INEXISTENTE.test(e.message)) throw e;
      estado.semOpcionais = true;
      return await consultarNos(p, montar(false));
    }
  } catch (e) {
    const texto = e instanceof Error ? e.message : String(e);
    // a assinatura também é sensível: se a API a ecoar, some junto com o segredo
    const assinaturas = [...texto.matchAll(/\b[0-9a-f]{64}\b/g)].map((m) => m[0]);
    throw erroSeguro(texto, [p.segredo, ...assinaturas], e instanceof ErroShopee && e.fatal, e instanceof ErroShopee && e.graphql);
  }
}
