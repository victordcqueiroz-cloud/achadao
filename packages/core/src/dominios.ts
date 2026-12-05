import type { Loja } from "./tipos";

export const DOMINIOS_PERMITIDOS: Record<Loja, string[]> = {
  shopee: ["shopee.com.br", "s.shopee.com.br"],
  mercadolivre: ["mercadolivre.com.br", "mercadolivre.com"],
  exemplo: ["example.com"],
};
