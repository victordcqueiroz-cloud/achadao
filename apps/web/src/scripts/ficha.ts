/**
 * Ficha rápida da oferta: um clique simples no card (ou no destaque da home) abre a oferta numa gaveta (celular) ou
 * numa janela central (PC), sem trocar de página. O conteúdo é o bloco [data-ficha] da própria /oferta/slug, baixado e
 * copiado com DOMParser: uma fonte de verdade só. O endereço vira /oferta/slug (pushState); Voltar fecha a ficha, e
 * fechar a ficha (×, fundo, Esc, arrastar) volta o endereço com history.back(). Sem JavaScript, ou se o carregamento
 * falhar, o link abre a página normalmente.
 */
import { ligarGaveta } from "./gaveta";
import { ligarGraficos } from "./grafico";
import { ligarFavoritos } from "./favoritos";
import { marcarVisto } from "./vistos";
import "./compartilhar";

const ESPERA_MS = 2500;

type EstadoFicha = { ficha: string };
const ehFicha = (estado: unknown): estado is EstadoFicha =>
  typeof estado === "object" && estado !== null && typeof (estado as { ficha?: unknown }).ficha === "string";

/** Slug de um caminho /oferta/slug (com ou sem barra no fim); null se não for desse formato. */
function slugDe(caminho: string): string | null {
  const m = /^\/oferta\/([^/]+)\/?$/.exec(caminho);
  if (!m?.[1]) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

function iniciar(dialogo: HTMLDialogElement, corpo: HTMLElement): void {
  let aberta: string | null = null; // slug na ficha
  let pedido = 0; // só o último carregamento vale
  let voltando = false; // history.back() pedido e o popstate ainda não chegou
  let tituloDaPagina = document.title;
  let ocupado: HTMLElement | null = null; // link com aria-busy enquanto a ficha baixa
  let limite: number | undefined; // tempo máximo de espera
  let corte: AbortController | null = null;

  /** Tira o "carregando" do link (CSS em gaveta.css) e cancela o relógio e o download pendentes. */
  const aquietar = (): void => {
    ocupado?.removeAttribute("aria-busy");
    ocupado = null;
    window.clearTimeout(limite);
    corte?.abort();
    corte = null;
  };

  const gaveta = ligarGaveta(dialogo, {
    aoDispensar: () => {
      if (!ehFicha(history.state)) return;
      voltando = true;
      history.back(); // o popstate que vem depois encontra a ficha já fechando e não faz nada
    },
  });
  dialogo.addEventListener("close", () => {
    if (dialogo.open) return;
    aberta = null;
    document.title = tituloDaPagina;
    // Fechou por outro caminho (ex.: o Voltar do Android fecha o dialog direto, sem "cancel") com o endereço ainda
    // de ficha: volta uma vez, para o endereço acompanhar. O popstate que vem depois só encontra a ficha fechada.
    if (!voltando && ehFicha(history.state)) {
      voltando = true;
      history.back();
    }
  });

  async function carregar(caminho: string, slug: string, empurrar: boolean, origem?: HTMLElement): Promise<void> {
    aquietar(); // um clique novo substitui o anterior
    const meu = ++pedido;
    let bloco: Element | null = null;
    let titulo = "";
    const meuCorte = new AbortController();
    corte = meuCorte;
    if (origem) {
      ocupado = origem;
      origem.setAttribute("aria-busy", "true");
    }
    // Rede lenta: depois de ESPERA_MS desiste da ficha e abre a página da oferta do jeito normal.
    limite = window.setTimeout(() => meuCorte.abort(), ESPERA_MS);
    try {
      const resposta = await fetch(caminho, { headers: { Accept: "text/html" }, signal: meuCorte.signal });
      if (resposta.ok) {
        const doc = new DOMParser().parseFromString(await resposta.text(), "text/html");
        bloco = doc.querySelector("[data-ficha]");
        titulo = doc.title;
      }
    } catch {
      bloco = null;
    }
    if (meu !== pedido) return; // outro card foi aberto (ou a ficha foi fechada) enquanto baixava (quem veio depois já limpou)
    aquietar();
    if (!bloco) {
      // Falhou: a página da oferta abre do jeito normal. Reabrindo pelo Avançar, o endereço já é o da oferta:
      // substitui a entrada em vez de empilhar outra igual.
      if (empurrar) location.assign(caminho);
      else location.replace(caminho);
      return;
    }
    corpo.replaceChildren(document.importNode(bloco, true));
    if (empurrar) history.pushState({ ficha: slug } satisfies EstadoFicha, "", caminho);
    if (!dialogo.open) tituloDaPagina = document.title;
    if (titulo) document.title = titulo;
    aberta = slug;
    ligarGraficos(corpo);
    ligarFavoritos(corpo);
    gaveta.abrir(origem);
    marcarVisto(slug);
  }

  // Fase de bolha: o segurar (segurar.ts) engole o clique que vem depois de salvar na captura, antes daqui.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || voltando) return;
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href^='/oferta/']") : null;
    if (!link || !link.closest(".card, .destaque") || (link.target !== "" && link.target !== "_self") || link.hasAttribute("download")) return;
    const slug = slugDe(link.pathname);
    if (!slug) return;
    e.preventDefault();
    void carregar(link.pathname, slug, true, link);
  });

  window.addEventListener("popstate", () => {
    voltando = false;
    const estado: unknown = history.state;
    if (ehFicha(estado)) {
      // Avançar de volta para uma ficha: abre de novo, sem empilhar outra entrada.
      if (aberta !== estado.ficha || !dialogo.open) void carregar(location.pathname, estado.ficha, false);
      return;
    }
    pedido += 1; // cancela um carregamento em andamento
    aquietar();
    gaveta.fechar(); // Voltar fecha a ficha (sem chamar back de novo)
  });

  // Voltou de outra página pelo cache (bfcache) com a ficha ainda aberta, mas o endereço já não é de ficha.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && dialogo.open && !ehFicha(history.state)) gaveta.fechar(true);
  });

  document.documentElement.dataset["fichaPronta"] = "";
}

const dialogo = document.querySelector<HTMLDialogElement>("dialog[data-ficha-dialogo]");
const corpo = dialogo?.querySelector<HTMLElement>("[data-ficha-corpo]");
if (dialogo && corpo) iniciar(dialogo, corpo);
