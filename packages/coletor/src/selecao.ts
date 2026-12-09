import type { Coletor } from "./coletor";
import { ColetorExemplo } from "./exemplo";
import { carregarBuscas as carregarBuscasPadrao, type Busca } from "./shopee/buscas";
import { ColetorShopee } from "./shopee/coletor-shopee";

export type OpcoesSelecao = {
  registrar?: (mensagem: string) => void;
  carregarBuscas?: () => Busca[];
};

const preenchida = (v: string | undefined): v is string => v !== undefined && v.trim() !== "";

/**
 * Com SHOPEE_APP_ID e SHOPEE_SECRET: só a Shopee (ofertas reais). Sem elas (ou com qualquer uma vazia,
 * como o GitHub entrega um segredo que não existe): só o exemplo, como antes. Os dois nunca rodam juntos,
 * para não misturar ofertas de exemplo com reais.
 */
export function escolherColetores(env: Record<string, string | undefined>, opcoes: OpcoesSelecao = {}): Coletor[] {
  const registrar = opcoes.registrar ?? ((m: string) => console.log(m));
  const appId = env["SHOPEE_APP_ID"];
  const segredo = env["SHOPEE_SECRET"];
  if (!preenchida(appId) || !preenchida(segredo)) {
    registrar("shopee: SHOPEE_APP_ID/SHOPEE_SECRET não definidos, coletor da Shopee pulado (usando o exemplo)");
    return [new ColetorExemplo(1)];
  }
  const buscas = (opcoes.carregarBuscas ?? carregarBuscasPadrao)();
  return [new ColetorShopee({ appId: appId.trim(), segredo: segredo.trim(), buscas, registrar })];
}
