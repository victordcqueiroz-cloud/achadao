import { foraDoPerfil, linkPermitido, type OfertaColetada } from "@achadao/core";
import type { Coletor, Reconferencia } from "../coletor";
import type { Busca } from "./buscas";
import { buscarOfertas, ErroShopee, type NoOferta } from "./cliente";

export type OpcoesColetorShopee = {
  appId: string;
  segredo: string;
  buscas: Busca[];
  // Injetáveis, para testar sem rede.
  fetch?: typeof fetch;
  agora?: () => number;
  esperar?: (ms: number) => Promise<void>;
  /** Tempo total (ms) que as consultas podem gastar; o job inteiro tem 15 min, e ainda há instalação e gravação. */
  orcamentoMs?: number;
  /** Onde registrar o andamento (padrão: console.log). Só recebe contagens e motivos, nunca links nem o segredo. */
  registrar?: (mensagem: string) => void;
};

type Conversao = { oferta: OfertaColetada } | { descarte: string };

/** Orçamento padrão de tempo da coleta: bem abaixo dos 15 min do job `coletar`. */
export const ORCAMENTO_PADRAO_MS = 8 * 60_000;
/** Teto de conferências por itemId por execução (uma consulta por item). */
export const MAXIMO_RECONFERENCIAS = 40;
/** Conferências todas vazias a partir deste número indicam consulta quebrada, não 5 ofertas que sumiram. */
export const LIMITE_DISJUNTOR = 5;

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
  if (foraDoPerfil(titulo)) return { descarte: `item ${itemId}: fora do perfil do site (peça, adesivo ou apostila)` };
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
      frete: null, // a API não informa frete: desconhecido, nunca "grátis"
      imagem: texto(no.imageUrl) ?? null, // a validação da coleta zera hosts fora de DOMINIOS_IMAGEM
      link: no.offerLink as string,
      disponivel: true,
      vendedorOficial: false, // a API não informa; não afirmar "loja oficial" sem saber
    },
  };
}

export class ColetorShopee implements Coletor {
  readonly loja = "shopee" as const;
  /** Coleta por busca: o que não apareceu hoje pode só ter saído do top da busca. */
  readonly ausenciaEsgota = false;
  /** true quando alguma busca não rodou ou falhou: o que faltou na coleta não prova nada. */
  incompleta = false;
  private readonly registrar: (mensagem: string) => void;
  private readonly agora: () => number;
  private readonly estado = { semOpcionais: false };
  private inicio: number;
  /** itemIds devolvidos nesta rodada: servem de controle positivo da reconferência. */
  private vistosNaRodada: string[] = [];

  constructor(private readonly opcoes: OpcoesColetorShopee) {
    this.registrar = opcoes.registrar ?? ((m) => console.log(m));
    this.agora = opcoes.agora ?? Date.now;
    this.inicio = this.agora();
  }

  private estourouOrcamento(): boolean {
    return this.agora() - this.inicio >= (this.opcoes.orcamentoMs ?? ORCAMENTO_PADRAO_MS);
  }

  private repassados() {
    const { fetch, agora, esperar } = this.opcoes;
    return { estado: this.estado, ...(fetch ? { fetch } : {}), ...(agora ? { agora } : {}), ...(esperar ? { esperar } : {}) };
  }

  /**
   * Uma consulta por busca, uma de cada vez. Uma busca que falha não derruba as outras: a coleta fica
   * `incompleta` (o processamento então não tira nada do ar). Só lança se nenhuma busca deu certo.
   * Credencial recusada (401/403/assinatura) e estouro do orçamento de tempo interrompem as buscas.
   */
  async coletar(): Promise<OfertaColetada[]> {
    const { appId, segredo, buscas } = this.opcoes;
    const ofertas: OfertaColetada[] = [];
    const vistos = new Set<string>();
    this.inicio = this.agora();
    this.incompleta = false;
    this.vistosNaRodada = [];
    let certas = 0;
    let ultimoErro: Error | null = null;
    for (const [i, busca] of buscas.entries()) {
      if (this.estourouOrcamento()) {
        this.incompleta = true;
        this.registrar(`shopee: orçamento de tempo esgotado, ${buscas.length - i} buscas não rodaram`);
        break;
      }
      let nos: NoOferta[];
      try {
        nos = await buscarOfertas({ appId, segredo, palavra: busca.palavra, limite: busca.limite, ...this.repassados() });
      } catch (e) {
        this.incompleta = true;
        ultimoErro = e instanceof Error ? e : new Error(String(e));
        this.registrar(`shopee: busca ${i + 1} de ${buscas.length} falhou: ${ultimoErro.message}`);
        if (e instanceof ErroShopee && e.fatal) {
          this.registrar("shopee: credencial ou assinatura recusada, demais buscas interrompidas");
          break;
        }
        continue;
      }
      certas++;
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
        this.vistosNaRodada.push(r.oferta.idNaLoja);
        ofertas.push(r.oferta);
      }
      this.registrar(
        `shopee: busca ${i + 1} de ${buscas.length} (${busca.categoria}): ${nos.length} itens, ${descartadas} descartados, ${repetidas} repetidos`,
      );
    }
    if (this.incompleta) this.registrar("shopee: coleta incompleta, nada será marcado como indisponível por ausência");
    if (certas === 0) throw new Error(`shopee: nenhuma busca deu certo${ultimoErro ? `: ${ultimoErro.message}` : ""}`);
    return ofertas;
  }

  /** Uma consulta por itemId: lista de nós, ou null se a consulta falhou (e `parar` diz se vale insistir). */
  private async consultarItem(itemId: string): Promise<{ nos: NoOferta[] } | { falhou: true; parar: boolean }> {
    const { appId, segredo } = this.opcoes;
    try {
      return { nos: await buscarOfertas({ appId, segredo, itemId, limite: 1, ...this.repassados() }) };
    } catch (e) {
      this.registrar("shopee: não consegui reconferir um item (nada marcado)");
      // credencial recusada ou erro GraphQL (schema/argumento): insistir só repete o erro
      return { falhou: true, parar: e instanceof ErroShopee && (e.fatal || e.graphql) };
    }
  }

  /**
   * Confere por itemId (uma consulta por item, no máximo MAXIMO_RECONFERENCIAS, sem passar do orçamento)
   * as ofertas que não vieram nas buscas. Lista vazia = a Shopee não oferece mais o item (ausente), mas só
   * se a consulta por itemId se provar confiável:
   * - controle positivo: antes de tudo, consulta um item que VEIO nesta rodada; se voltar vazio (ou falhar),
   *   a consulta por itemId não funciona e nada é marcado;
   * - disjuntor: 5 ou mais conferências, todas vazias, indicam consulta quebrada: nada é marcado;
   * - erro GraphQL ou credencial recusada interrompe a reconferência.
   * Erro, id fora do formato ou coleta incompleta: nem encontrada nem ausente.
   */
  async reconferir(idsNaLoja: string[]): Promise<Reconferencia> {
    const resultado: Reconferencia = { encontradas: [], ausentes: [] };
    if (this.incompleta) return resultado;
    const controle = this.vistosNaRodada[0]?.split(":")[2];
    if (controle === undefined) {
      this.registrar("shopee: reconferência pulada (nenhum item desta rodada para servir de controle)");
      return resultado;
    }
    const resp = await this.consultarItem(controle);
    if ("falhou" in resp || resp.nos.length === 0) {
      this.registrar("shopee: reconferência abortada (a consulta por itemId falhou no controle), nada marcado");
      return resultado;
    }
    let consultas = 1;
    let vazios = 0;
    const ausentes: string[] = [];
    for (const id of idsNaLoja) {
      const [prefixo, shopId, itemId] = id.split(":");
      if (prefixo !== "shopee" || !shopId || !itemId || !/^\d+$/.test(itemId)) continue;
      if (consultas > MAXIMO_RECONFERENCIAS || this.estourouOrcamento()) break;
      consultas++;
      const r = await this.consultarItem(itemId);
      if ("falhou" in r) {
        if (r.parar) break;
        continue;
      }
      // categoria vazia: o processamento mantém a já gravada
      const achada = r.nos.map((no) => converterNo(no, "")).find((c) => "oferta" in c && c.oferta.idNaLoja === id);
      if (achada && "oferta" in achada) resultado.encontradas.push(achada.oferta);
      else if (r.nos.length === 0) {
        vazios++;
        ausentes.push(id);
        if (resultado.encontradas.length === 0 && vazios >= LIMITE_DISJUNTOR) break;
      }
    }
    if (resultado.encontradas.length === 0 && vazios >= LIMITE_DISJUNTOR) {
      this.registrar(`shopee: reconferência suspeita (${vazios} itens seguidos vazios), nada marcado`);
    } else {
      resultado.ausentes.push(...ausentes);
    }
    this.registrar(
      `shopee: reconferência: ${consultas} consultas, ${resultado.encontradas.length} ainda existem, ${resultado.ausentes.length} ausentes`,
    );
    return resultado;
  }
}
