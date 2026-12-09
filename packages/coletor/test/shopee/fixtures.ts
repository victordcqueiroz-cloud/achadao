/** Respostas gravadas à mão no formato documentado de productOfferV2 (sem rede). */
export const SEGREDO = "segredo-super-secreto-123";
export const APP_ID = "987654";

export type NoBruto = Record<string, unknown>;

export const noCompleto = (itemId: string, extra: NoBruto = {}): NoBruto => ({
  itemId,
  productName: `Headset Gamer ${itemId}`,
  priceMin: "199.90",
  priceMax: "249.90",
  imageUrl: `https://down-br.img.susercontent.com/file/img-${itemId}`,
  productLink: `https://shopee.com.br/product/555/${itemId}`,
  offerLink: `https://s.shopee.com.br/aff${itemId}`,
  shopId: "555",
  shopName: "Loja Teste",
  commissionRate: "0.08",
  priceDiscountRate: 20,
  sales: 1200,
  ratingStar: "4.8",
  ...extra,
});

export const respostaOk = (nos: NoBruto[], hasNextPage = false) => ({
  data: { productOfferV2: { nodes: nos, pageInfo: { page: 1, limit: nos.length, hasNextPage } } },
});

export const respostaJson = (corpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
