import { filtrarOrdenar, type Filtravel, type FiltrosOfertas } from "../lib/filtrar";
import { ICONES } from "../lib/icones";
import { atributosDoLi, dadosDoItem, lerItensLista } from "../lib/pagina-inicio";
import { iniciarInclinacao } from "./animacoes";
import { criarCardLeve } from "./card-leve";
import { EVENTO, lerFavoritos, ligarFavoritos } from "./favoritos";
import { ligarGaveta } from "./gaveta";

type Card = Filtravel & { li: HTMLElement; slug: string };

function iniciar(): void {
  const form = document.querySelector<HTMLFormElement>("form[data-filtros]");
  const lista = document.querySelector<HTMLElement>("[data-lista]");
  if (!form || !lista) return;

  const lerCard = (li: HTMLElement): Card => ({
    li,
    slug: li.dataset["oferta"] ?? "",
    preco: Number(li.dataset["preco"]),
    frete: li.dataset["frete"] === undefined ? null : Number(li.dataset["frete"]), // sem atributo = frete desconhecido
    disponivel: li.dataset["disponivel"] === "true",
    vendedorOficial: li.dataset["oficial"] === "true",
    ultimaConferencia: li.dataset["ultimaConferencia"] ?? "",
    loja: li.dataset["loja"] ?? "",
    selo: {
      descontoReal: li.dataset["descontoReal"] === "" ? null : Number(li.dataset["descontoReal"]),
      selo: li.dataset["selo"] === "menor_preco" ? "menor_preco" : li.dataset["selo"] === "maquiado" ? "maquiado" : "normal",
    },
  });

  // A entrada (card-pop) roda uma vez: reordenar/esconder reanexa os <li> e a reiniciaria em todos.
  const jaEntrou = (c: Card): void => c.li.querySelector(".card")?.classList.add("entrou");
  const ligarEntrada = (c: Card): void => {
    const el = c.li.querySelector<HTMLElement>(".card");
    el?.addEventListener("animationend", (e) => {
      if (e.target === el) jaEntrou(c);
    });
  };
  const cards: Card[] = [...lista.querySelectorAll<HTMLElement>("li[data-oferta]")].map(lerCard);
  cards.forEach(ligarEntrada);

  // Página inicial dividida: o HTML traz a primeira página e o resto vem do JSON na primeira vez que precisar.
  const porPagina = Number(lista.dataset["porPagina"]) || Infinity;
  const total = Number(lista.dataset["total"]) || cards.length;
  const caminhoResto = lista.dataset["resto"];
  let limite = porPagina;
  let carregado = caminhoResto === undefined;
  let carregando: Promise<void> | null = null;
  const botaoMais = document.querySelector<HTMLButtonElement>("[data-ver-mais]");
  const semJs = document.querySelector<HTMLElement>("[data-ver-mais-sem-js]");
  const erroMais = document.querySelector<HTMLElement>("[data-erro-mais]");
  const carregarResto = (): Promise<void> => {
    if (carregado || !caminhoResto) return Promise.resolve();
    carregando ??= fetch(caminhoResto)
      .then((r) => {
        if (!r.ok) throw new Error(`${caminhoResto}: ${r.status}`);
        return r.json() as Promise<unknown>;
      })
      .then((json) => {
        const favoritos = lerFavoritos();
        const jaTem = new Set(cards.map((c) => c.slug));
        for (const item of lerItensLista(json)) {
          if (jaTem.has(item.slug)) continue;
          const li = criarCardLeve(item, { favorito: favoritos.has(item.slug) });
          for (const [k, v] of Object.entries(atributosDoLi(dadosDoItem(item)))) li.setAttribute(k, v);
          li.hidden = true;
          lista.append(li);
          const c = lerCard(li);
          ligarEntrada(c);
          cards.push(c);
        }
        ligarFavoritos(lista);
        iniciarInclinacao();
        carregado = true;
        if (erroMais) erroMais.textContent = "";
      })
      .catch(() => {
        // Falha de rede: a lista continua com o que tem e a próxima tentativa baixa de novo.
        if (erroMais) erroMais.textContent = "Não foi possível carregar mais ofertas agora. Tente de novo.";
      })
      .finally(() => {
        carregando = null;
      });
    return carregando;
  };

  const marcado = (nome: string) => form.querySelector<HTMLInputElement>(`input[name="${nome}"]`)?.checked ?? false;
  const status = form.querySelector<HTMLElement>("[data-status]");
  const vazio = document.querySelector<HTMLElement>("[data-sem-resultado]");
  const barra = document.querySelector<HTMLElement>("[data-barra]");
  const gavetaEl = document.querySelector<HTMLDialogElement>("[data-gaveta-filtros]");
  const corpo = gavetaEl?.querySelector<HTMLElement>("[data-corpo]");
  const lateral = document.querySelector<HTMLElement>("[data-lateral]");
  const botaoFiltros = barra?.querySelector<HTMLButtonElement>("[data-abrir-filtros]");
  const botaoOrdem = barra?.querySelector<HTMLButtonElement>("[data-ordem-rapida]");
  const nomeOrdem = barra?.querySelector<HTMLElement>("[data-ordem-nome]");
  const aplicados = barra?.querySelector<HTMLElement>("[data-aplicados]");
  const contagem = barra?.querySelector<HTMLElement>("[data-contagem]");
  const nFiltros = barra?.querySelector<HTMLElement>("[data-n-filtros]");
  const nFiltrosValor = barra?.querySelector<HTMLElement>("[data-n-filtros-valor]");
  const ver = gavetaEl?.querySelector<HTMLElement>("[data-ver]");
  const verN = gavetaEl?.querySelector<HTMLElement>("[data-ver-n]");
  const verRotulo = gavetaEl?.querySelector<HTMLElement>("[data-ver-rotulo]");
  if (!barra || !gavetaEl || !corpo) return;

  const NOMES_ORDEM = { real: "Desconto real", menor: "Menor preço", recente: "Conferidas agora" } as const;
  const caixas = [...form.querySelectorAll<HTMLInputElement>("input[type=checkbox]")];
  const radios = [...form.querySelectorAll<HTMLInputElement>("input[name=ordem]")];
  const rotuloDe = (i: HTMLInputElement): string => i.closest("label")?.textContent?.trim() ?? i.name;
  const plural = (n: number): string => (n === 1 ? "oferta" : "ofertas");

  // Uma pílula removível (×) por filtro ativo. As pílulas são reaproveitadas entre as atualizações: nada pisca nem repete a entrada.
  const pilulas = new Map<HTMLInputElement, HTMLButtonElement>();
  const criarPilula = (i: HTMLInputElement): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "aplic";
    b.setAttribute("aria-label", `Remover filtro ${rotuloDe(i)}`);
    b.append(rotuloDe(i));
    const x = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [k, v] of Object.entries({ class: "icone", viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) x.setAttribute(k, v);
    x.innerHTML = ICONES.fechar; // forma estática do próprio site
    b.append(x);
    b.addEventListener("click", () => {
      const posicao = [...(aplicados?.children ?? [])].indexOf(b);
      i.checked = false;
      form.dispatchEvent(new Event("change", { bubbles: true }));
      // A pílula some: o foco vai para a vizinha (ou para o botão de ordem), nunca se perde.
      const filhos = [...(aplicados?.children ?? [])] as HTMLElement[];
      (filhos[posicao] ?? filhos[posicao - 1] ?? botaoOrdem)?.focus();
    });
    return b;
  };
  const desenharPilulas = (): number => {
    if (!aplicados) return 0;
    const ativos = caixas.filter((i) => i.checked);
    for (const [i, b] of pilulas) {
      if (!i.checked) {
        b.remove();
        pilulas.delete(i);
      }
    }
    ativos.forEach((i, pos) => {
      let b = pilulas.get(i);
      if (!b) {
        b = criarPilula(i);
        pilulas.set(i, b);
      }
      if (aplicados.children[pos] !== b) aplicados.insertBefore(b, aplicados.children[pos] ?? null);
    });
    return ativos.length;
  };
  let ultimoN = -1;
  const pulsar = (n: number): void => {
    if (ultimoN !== -1 && n !== ultimoN && verN) {
      verN.classList.remove("pulo");
      void verN.offsetWidth; // reinicia a animação
      verN.classList.add("pulo");
    }
    ultimoN = n;
  };

  const aplicar = (): void => {
    const ordem = form.querySelector<HTMLInputElement>("input[name=ordem]:checked")?.value;
    const f: FiltrosOfertas = {
      freteGratis: marcado("freteGratis"),
      oficial: marcado("oficial"),
      esconderEsgotados: marcado("esconderEsgotados"),
      menor60: marcado("menor60"),
      lojas: new Set(Array.from(form.querySelectorAll<HTMLInputElement>("input[name=loja]:checked"), (i) => i.value)),
      ordem: ordem === "menor" || ordem === "recente" ? ordem : "real",
    };
    for (const c of cards) {
      // Entrada já terminada (sem animação ativa): não deixa repetir.
      if (c.li.querySelector(".card")?.getAnimations().length === 0) jaEntrou(c);
    }
    const favoritos = marcado("favoritos") ? lerFavoritos() : null;
    const filtradas = filtrarOrdenar(cards, f).filter((c) => !favoritos || favoritos.has(c.slug));
    const visiveis = filtradas.slice(0, limite);
    const mostrar = new Set(visiveis);
    for (const c of cards) c.li.hidden = !mostrar.has(c);
    for (const c of visiveis) lista.append(c.li); // reordena os mesmos elementos, sem recriar nada
    // Antes de baixar o resto não há filtro ligado (mexer num filtro baixa primeiro): o total é o da lista inteira.
    const n = carregado ? filtradas.length : total;
    if (botaoMais) botaoMais.hidden = n <= visiveis.length;
    if (status) status.textContent = `${n} ${plural(n)}`;
    if (contagem) contagem.textContent = `${n} ${plural(n)}`;
    if (verN) verN.textContent = String(n);
    if (verRotulo) verRotulo.textContent = plural(n);
    pulsar(n);
    if (vazio) vazio.hidden = n > 0;
    const ativos = desenharPilulas();
    if (nFiltros && nFiltrosValor) {
      nFiltros.hidden = ativos === 0;
      nFiltrosValor.textContent = String(ativos);
    }
    for (const b of document.querySelectorAll<HTMLElement>("[data-barra] [data-limpar], [data-gaveta-filtros] [data-limpar], form[data-filtros] [data-limpar]")) b.hidden = ativos === 0;
    const atual = radios.find((r) => r.checked)?.value;
    if (nomeOrdem) nomeOrdem.textContent = NOMES_ORDEM[atual === "menor" || atual === "recente" ? atual : "real"];
  };

  const avisar = (): void => void form.dispatchEvent(new Event("change", { bubbles: true }));
  const limpar = (): void => {
    let mudou = false;
    for (const i of caixas) {
      if (i.checked) {
        i.checked = false;
        mudou = true;
      }
    }
    if (mudou) avisar();
  };
  for (const b of document.querySelectorAll<HTMLElement>("[data-barra] [data-limpar], [data-gaveta-filtros] [data-limpar], form[data-filtros] [data-limpar]")) b.addEventListener("click", limpar);

  // A ordem rápida passa para a próxima (real, menor, recente, real...).
  botaoOrdem?.addEventListener("click", () => {
    const pos = radios.findIndex((r) => r.checked);
    const proximo = radios[(pos + 1) % radios.length];
    if (!proximo) return;
    proximo.checked = true;
    avisar();
  });

  // Se a lista estiver fora da vista, leva a página até ela (a barra presa não cobre o primeiro card).
  const rolarParaLista = (): void => {
    const r = lista.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight * 0.75) return;
    const topo = Number.parseFloat(getComputedStyle(barra).top) || 0;
    const y = r.top + window.scrollY - topo - barra.offsetHeight - 8;
    window.scrollTo({ top: Math.max(0, y), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  // Gaveta (celular): a lista atrás já muda; ao abrir guardo o estado e, se for dispensada, volto a ele.
  let rascunho: [HTMLInputElement, boolean][] = [];
  const gaveta = ligarGaveta(gavetaEl, {
    aoDispensar: () => {
      let mudou = false;
      for (const [i, marcada] of rascunho) {
        if (i.checked !== marcada) {
          i.checked = marcada;
          mudou = true;
        }
      }
      if (mudou) avisar();
    },
  });
  botaoFiltros?.addEventListener("click", () => {
    rascunho = [...caixas, ...radios].map((i) => [i, i.checked]);
    gaveta.abrir(botaoFiltros);
  });
  ver?.addEventListener("click", () => {
    gaveta.fechar();
    rolarParaLista();
  });

  // O mesmo formulário vive na gaveta (celular) ou na lateral (de 64rem em diante).
  const pc = window.matchMedia("(min-width: 64rem)");
  const posicionar = (): void => {
    const foco = form.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const abertaAntes = gavetaEl.open;
    if (pc.matches && lateral) {
      gaveta.fechar(true); // sem desfazer: o que estava marcado continua marcado
      lateral.append(form);
      form.dataset["lugar"] = "lateral";
      if (abertaAntes) {
        // Mover o form tira o foco do controle e o botão Filtros sumiu: o foco vai para o mesmo controle (ou o primeiro) na lateral.
        const igual = foco?.matches("input") ? form.querySelector<HTMLElement>(`input[name="${foco.getAttribute("name")}"][value="${foco.getAttribute("value") ?? ""}"]`) ?? form.querySelector<HTMLElement>(`input[name="${foco.getAttribute("name")}"]`) : null;
        (igual ?? form.querySelector<HTMLElement>("input"))?.focus({ preventScroll: true });
      }
    } else {
      corpo.append(form);
      form.dataset["lugar"] = "gaveta";
    }
  };
  pc.addEventListener("change", posicionar);
  posicionar();
  form.addEventListener("change", () => {
    if (pc.matches && lateral) rolarParaLista(); // no PC o filtro vale na hora
  });
  barra.hidden = false;
  form.hidden = false;
  // Cada mudança de filtro volta para a primeira página; com a lista dividida, baixa o resto antes de filtrar.
  form.addEventListener("change", () => {
    limite = porPagina;
    if (carregado) aplicar();
    else void carregarResto().then(aplicar);
  });
  if (botaoMais) {
    semJs?.setAttribute("hidden", "");
    botaoMais.addEventListener("click", async () => {
      const antes = [...lista.querySelectorAll<HTMLElement>("li[data-oferta]:not([hidden])")].length;
      botaoMais.disabled = true;
      await carregarResto();
      botaoMais.disabled = false;
      if (!carregado) return; // falhou: o aviso já diz, e o botão tenta de novo
      limite += porPagina;
      aplicar();
      // O foco vai para o primeiro card novo, para o teclado e o leitor de tela seguirem dali.
      const novo = lista.querySelectorAll<HTMLElement>("li[data-oferta]:not([hidden])")[antes];
      novo?.querySelector<HTMLAnchorElement>(".titulo a")?.focus();
    });
  }
  form.addEventListener("submit", (e) => e.preventDefault());
  document.addEventListener(EVENTO, () => {
    if (marcado("favoritos")) aplicar();
  });
  aplicar();
}

iniciar();
