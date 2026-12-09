import type { Loja } from "./tipos";

/**
 * Lojas cujos links só valem com o host exato da lista (sem subdomínios): um subdomínio com redirecionamento
 * aberto não vira link "permitido" (B6 da revisão de segurança).
 */
export const LOJAS_COM_HOST_EXATO: ReadonlySet<Loja> = new Set<Loja>(["shopee"]);

/** Hosts aceitos nos links de afiliado (o host ou qualquer subdomínio dele). */
export const DOMINIOS_PERMITIDOS: Record<Loja, string[]> = {
  shopee: ["shopee.com.br", "s.shopee.com.br", "shope.ee"], // hosts exatos (LOJAS_COM_HOST_EXATO)
  mercadolivre: ["mercadolivre.com.br", "mercadolivre.com"],
  exemplo: ["example.com"],
};

/**
 * Hosts aceitos nas fotos das ofertas (o host ou qualquer subdomínio dele). Foto fora daqui é gravada
 * como null. A CSP (img-src em apps/web/public/_headers) precisa cobrir os hosts das lojas reais.
 * PROVISÓRIO: confirmar estes hosts contra as respostas reais das APIs de afiliados no Plano 4.
 */
export const DOMINIOS_IMAGEM: Record<Loja, string[]> = {
  shopee: ["down-br.img.susercontent.com", "susercontent.com", "cf.shopee.com.br"],
  mercadolivre: ["http2.mlstatic.com", "mlstatic.com"],
  exemplo: ["example.com"],
};
