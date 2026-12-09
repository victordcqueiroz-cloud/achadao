import { montarAutorizacao } from "./assinatura";

export const URL_API = "https://open-api.affiliate.shopee.com.br/graphql";

const TIMEOUT_MS = 15_000;
const NOVAS_TENTATIVAS = 2;
const ESPERA_BASE_MS = 1_000;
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
  palavra: string;
  limite: number;
  pagina?: number;
  /** Pede também priceDiscountRate/sales/ratingStar (opcionais; se a API recusar, tenta de novo sem eles). */
  incluirOpcionais?: boolean;
  // Injetáveis, para testar sem rede e sem esperar de verdade.
  fetch?: typeof fetch;
  agora?: () => number;
  esperar?: (ms: number) => Promise<void>;
  timeoutMs?: number;
};

const CAMPOS_BASE = "itemId productName priceMin priceMax imageUrl productLink offerLink shopId shopName commissionRate";
const CAMPOS_OPCIONAIS = "priceDiscountRate sales ratingStar";

function consulta(incluirOpcionais: boolean): string {
  const campos = incluirOpcionais ? `${CAMPOS_BASE} ${CAMPOS_OPCIONAIS}` : CAMPOS_BASE;
  return (
    "query Ofertas($keyword: String, $page: Int, $limit: Int) { " +
    "productOfferV2(keyword: $keyword, page: $page, limit: $limit) { " +
    `nodes { ${campos} } pageInfo { page limit hasNextPage } } }`
  );
}

const esperarDeVerdade = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Erro sem causa encadeada e sem o segredo nem a assinatura em lugar nenhum (mensagem ou stack). */
function erroSeguro(mensagem: string, segredos: string[]): Error {
  let texto = mensagem;
  for (const s of segredos) if (s !== "") texto = texto.split(s).join("[oculto]");
  const e = new Error(texto.slice(0, MENSAGEM_MAX * 3));
  e.stack = `Error: ${e.message}`;
  return e;
}

class ErroDefinitivo extends Error {}
class ErroGraphql extends Error {}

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
  if (!resposta.ok) throw new ErroDefinitivo(`Shopee respondeu HTTP ${resposta.status}`); // corpo nunca é lido nem repetido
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

function extrairNos(json: unknown): NoOferta[] {
  const raiz = (json ?? {}) as { errors?: unknown; data?: { productOfferV2?: { nodes?: unknown } } };
  if (Array.isArray(raiz.errors) && raiz.errors.length > 0) {
    const mensagens = raiz.errors
      .slice(0, 3)
      .map((e) => String((e as { message?: unknown } | null)?.message ?? "erro sem mensagem").slice(0, MENSAGEM_MAX));
    throw new ErroGraphql(`erro GraphQL da Shopee: ${mensagens.join("; ")}`);
  }
  const nos = raiz.data?.productOfferV2?.nodes;
  if (!Array.isArray(nos)) throw new ErroDefinitivo("resposta da Shopee fora do formato esperado (sem productOfferV2.nodes)");
  return nos as NoOferta[];
}

/** Uma consulta `productOfferV2` por palavra-chave. Devolve os nós como vieram; a conversão fica no coletor. */
export async function buscarOfertas(p: ParamsBusca): Promise<NoOferta[]> {
  const montar = (opcionais: boolean) =>
    JSON.stringify({
      query: consulta(opcionais),
      variables: { keyword: p.palavra, page: p.pagina ?? 1, limit: p.limite },
    });
  const segredos = [p.segredo];
  try {
    const opcionais = p.incluirOpcionais ?? true;
    try {
      return extrairNos(await comNovasTentativas(p, montar(opcionais)));
    } catch (e) {
      // Os campos opcionais são palpite sobre o schema: se a API recusar a consulta, tenta só com os documentados.
      if (!(e instanceof ErroGraphql) || !opcionais) throw e;
      return extrairNos(await comNovasTentativas(p, montar(false)));
    }
  } catch (e) {
    const texto = e instanceof Error ? e.message : String(e);
    // a assinatura também é sensível: se a API a ecoar, some junto com o segredo
    const assinaturas = [...texto.matchAll(/\b[0-9a-f]{64}\b/g)].map((m) => m[0]);
    throw erroSeguro(texto, [...segredos, ...assinaturas]);
  }
}
