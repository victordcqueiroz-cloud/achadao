import { linkPermitido, type OfertaColetada } from "@achadao/core";
import type { Coletor } from "../coletor";
import type { Busca } from "./buscas";
import { buscarOfertas, type NoOferta } from "./cliente";

export type OpcoesColetorShopee = {
  appId: string;
  segredo: string;
  buscas: Busca[];
  // Injetáveis, para testar sem rede.
  fetch?: typeof fetch;
  agora?: () => number;
  esperar?: (ms: number) => Promise<void>;
  /** Onde registrar o andamento (padrão: console.log). Só recebe contagens e motivos, nunca links nem o segredo. */
  registrar?: (mensagem: string) => void;
};

type Conversao = { oferta: OfertaColetada } | { descarte: string };

const centavos = (n: number) => Math.round(n * 100) / 100;

/** Número vindo como texto ou número; undefined se não for finito. */
function numero(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

const texto = (v: unknown): string | undefined => {
  if (typeof v === "string" && v.trim() !== "") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return undefined;
};

/** Converte um nó em oferta. `precoDe` e os demais opcionais nunca impedem a gravação. */
export function converterNo(no: NoOferta, categoria: string): Conversao {
  const itemId = texto(no.itemId);
  const shopId = texto(no.shopId);
  if (itemId === undefined || shopId === undefined) return { descarte: "sem itemId ou shopId" };
  const preco = numero(no.priceMin);
  if (preco === undefined || preco <= 0) return { descarte: `item ${itemId}: preço inválido` };
  const titulo = texto(no.productName);
  if (titulo === undefined) return { descarte: `item ${itemId}: sem título` };
  // O link vem de fora: só entra se o host estiver em DOMINIOS_PERMITIDOS.shopee (o endereço nunca é registrado).
  if (!linkPermitido("shopee", no.offerLink)) return { descarte: `item ${itemId}: link fora dos domínios permitidos` };

  const taxa = numero(no.priceDiscountRate);
  const precoDe = taxa !== undefined && taxa > 0 && taxa < 100 ? centavos(preco / (1 - taxa / 100)) : null;

  return {
    oferta: {
      loja: "shopee",
      idNaLoja: `shopee:${shopId}:${itemId}`,
      titulo,
      categoria,
      preco: centavos(preco),
      precoDe,
      frete: 0, // a API não informa frete
      imagem: texto(no.imageUrl) ?? null, // a validação da coleta zera hosts fora de DOMINIOS_IMAGEM
      link: no.offerLink as string,
      disponivel: true,
      vendedorOficial: false, // a API não informa; não afirmar "loja oficial" sem saber
    },
  };
}

export class ColetorShopee implements Coletor {
  readonly loja = "shopee" as const;
  private readonly registrar: (mensagem: string) => void;

  constructor(private readonly opcoes: OpcoesColetorShopee) {
    this.registrar = opcoes.registrar ?? ((m) => console.log(m));
  }

  /**
   * Uma consulta por busca, uma de cada vez. Se qualquer consulta falhar, a coleta inteira falha:
   * devolver só parte faria o processamento marcar como indisponível o que ficou de fora.
   */
  async coletar(): Promise<OfertaColetada[]> {
    const { appId, segredo, buscas } = this.opcoes;
    const ofertas: OfertaColetada[] = [];
    const vistos = new Set<string>();
    for (const [i, busca] of buscas.entries()) {
      let nos: NoOferta[];
      try {
        nos = await buscarOfertas({
          appId,
          segredo,
          palavra: busca.palavra,
          limite: busca.limite,
          ...(this.opcoes.fetch ? { fetch: this.opcoes.fetch } : {}),
          ...(this.opcoes.agora ? { agora: this.opcoes.agora } : {}),
          ...(this.opcoes.esperar ? { esperar: this.opcoes.esperar } : {}),
        });
      } catch (e) {
        throw new Error(`shopee: busca ${i + 1} de ${buscas.length} falhou: ${e instanceof Error ? e.message : String(e)}`);
      }
      let repetidas = 0;
      let descartadas = 0;
      for (const no of nos) {
        const r = converterNo(no, busca.categoria);
        if ("descarte" in r) {
          descartadas++;
          this.registrar(`shopee: oferta descartada (${r.descarte})`);
          continue;
        }
        if (vistos.has(r.oferta.idNaLoja)) {
          repetidas++; // fica a primeira categoria
          continue;
        }
        vistos.add(r.oferta.idNaLoja);
        ofertas.push(r.oferta);
      }
      this.registrar(
        `shopee: busca ${i + 1} de ${buscas.length} (${busca.categoria}): ${nos.length} itens, ${descartadas} descartados, ${repetidas} repetidos`,
      );
    }
    return ofertas;
  }
}
