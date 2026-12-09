import { buscar, emAlta, marcarTrecho, sugerirCategorias, type ItemBusca } from "../lib/busca";
import { formatarPreco } from "../lib/formato";
import { ICONES, type NomeIcone } from "../lib/icones";
import { adicionarRecente } from "../lib/recentes";
import { carregarIndice } from "./indice-busca";

const CHAVE_RECENTES = "achadao:recentes";
const MAX_OFERTAS = 6;
const SVG_NS = "http://www.w3.org/2000/svg";

/** Quando o armazenamento está bloqueado (Safari privado), os recentes valem até recarregar a página. */
let memoria: string[] | null = null;

function lerRecentes(): string[] {
  if (memoria) return [...memoria];
  try {
    const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? "[]");
    return Array.isArray(bruto) ? bruto.filter((x): x is string => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

function gravarRecentes(lista: string[]): void {
  try {
    localStorage.setItem(CHAVE_RECENTES, JSON.stringify(lista));
    memoria = null;
  } catch {
    memoria = [...lista];
  }
}

function registrar(termo: string): void {
  gravarRecentes(adicionarRecente(lerRecentes(), termo));
}

function icone(nome: NomeIcone): SVGSVGElement {
  const s = document.createElementNS(SVG_NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" }))
    s.setAttribute(k, v);
  s.innerHTML = ICONES[nome]; // só os traços fixos de lib/icones.ts, nunca texto vindo da pessoa ou do JSON
  return s;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/** Linha do painel: ícone, texto e, no fim, o preço ou a seta. */
function linha(href: string, nome: NomeIcone, conteudo: (Node | string)[], fim?: Node): HTMLAnchorElement {
  const a = el("a", "sug-linha");
  a.href = href;
  const texto = el("span", "sug-texto");
  texto.append(...conteudo);
  a.append(icone(nome), texto, fim ?? icone("direita"));
  return a;
}

const titulo = (texto: string): HTMLHeadingElement => el("h4", "sug-titulo", texto);

function iniciar(): void {
  const form = document.querySelector<HTMLFormElement>("form[data-busca]");
  const campo = form?.querySelector<HTMLInputElement>("input[type=search]");
  const painel = form?.querySelector<HTMLElement>("[data-sugestoes]");
  const status = form?.querySelector<HTMLElement>("[data-busca-status]");
  if (!form || !campo || !painel || !status) return;

  form.dataset["pronta"] = ""; // sinal de que o JavaScript da busca já rodou (usado pelos testes)

  /** O índice só vem uma vez e, se a rede falhar, o painel segue sem ele (e tenta de novo na próxima abertura). */
  const carregar = (): Promise<ItemBusca[] | null> => carregarIndice().catch(() => null);

  const topo = form.closest("header");
  const celular = matchMedia("(max-width: 63.999rem)");
  /** No celular o painel cobre a tela abaixo do cabeçalho: a altura do cabeçalho muda ao rolar, então é medida aqui. */
  const medir = (): void => {
    if (!topo || painel.hidden || !celular.matches) return;
    painel.style.setProperty("--sug-topo", `${Math.round(topo.getBoundingClientRect().bottom)}px`);
  };

  let versao = 0;

  /** Mostra o painel só quando há o que mostrar (nada de caixa vazia com borda). */
  const exibir = (): void => {
    painel.hidden = painel.childElementCount === 0;
    campo.setAttribute("aria-expanded", String(!painel.hidden));
    medir();
  };

  const desenhar = async (): Promise<void> => {
    const minha = ++versao;
    const termo = campo.value.trim();
    const filhos: Node[] = [];

    if (termo === "") {
      status.textContent = "";
      const recentes = lerRecentes();
      if (recentes.length > 0) {
        const cab = el("div", "sug-cabecalho");
        const limpar = el("button", "sug-limpar", "Limpar");
        limpar.type = "button";
        limpar.dataset["limpar"] = "";
        cab.append(titulo("Buscas recentes"), limpar);
        const lista = el("div", "sug-lista");
        for (const r of recentes) lista.append(linha(`/busca?q=${encodeURIComponent(r)}`, "relogio", [r]));
        filhos.push(cab, lista);
      }
      painel.replaceChildren(...filhos);
      exibir();
      const dados = await carregar();
      if (minha !== versao || !dados) return;
      const alta = emAlta(dados);
      if (alta.length === 0) return;
      const chips = el("div", "sug-chips");
      for (const c of alta) {
        const a = el("a", "sug-chip", c.nome);
        a.href = `/categoria/${encodeURIComponent(c.slug)}`;
        chips.append(a);
      }
      painel.append(titulo("Em alta"), chips);
      exibir();
      return;
    }

    const dados = await carregar();
    if (minha !== versao) return;
    if (!dados) {
      painel.replaceChildren();
      exibir();
      return;
    }
    const achados = buscar(dados, termo);
    status.textContent = achados.length === 0 ? "Nenhuma oferta encontrada" : `${achados.length} ${achados.length === 1 ? "resultado" : "resultados"}`;

    const lista = el("div", "sug-lista");
    for (const c of sugerirCategorias(dados, termo)) {
      lista.append(linha(`/categoria/${encodeURIComponent(c.slug)}`, "categorias", [`"${termo}" em `, el("b", undefined, c.nome)]));
    }
    if (achados.length === 0) {
      filhos.push(lista, el("p", "sug-vazio", `Nada para "${termo}". Tente uma palavra mais curta, como "fone" ou "tv".`));
    } else {
      const ofertas = el("div", "sug-lista");
      for (const o of achados.slice(0, MAX_OFERTAS)) {
        const trecho = marcarTrecho(o.titulo, termo);
        const partes: (Node | string)[] = [];
        if (trecho) partes.push(trecho.antes, el("mark", undefined, trecho.marcado), trecho.depois);
        else partes.push(o.titulo);
        ofertas.append(linha(`/oferta/${encodeURIComponent(o.slug)}`, "buscar", partes, el("span", "sug-preco", formatarPreco(o.preco))));
      }
      const todos = linha(`/busca?q=${encodeURIComponent(termo)}`, "buscar", ["Ver todos para \"", el("b", undefined, termo), "\""]);
      todos.dataset["todos"] = "";
      filhos.push(lista, titulo("Ofertas"), ofertas, todos);
    }
    painel.replaceChildren(...filhos);
    exibir();
  };

  /** Devolve o foco ao campo sem reabrir o painel (o foco por código não é "a pessoa focou"). */
  let focoPorCodigo = false;
  const focarCampo = (): void => {
    focoPorCodigo = true;
    campo.focus();
    focoPorCodigo = false;
  };

  const fechar = (): void => {
    versao++;
    painel.hidden = true;
    campo.setAttribute("aria-expanded", "false");
  };

  campo.addEventListener("focus", () => {
    if (!focoPorCodigo) void desenhar();
  });
  campo.addEventListener("input", () => void desenhar());
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !painel.hidden) {
      fechar();
    } else if (e.key === "ArrowDown" && !painel.hidden) {
      e.preventDefault();
      painel.querySelector<HTMLElement>("a, button")?.focus();
    }
  });
  painel.addEventListener("keydown", (e) => {
    const itens = [...painel.querySelectorAll<HTMLElement>("a, button")];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      fechar();
      focarCampo();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (e.key === "ArrowUp" && i <= 0) focarCampo();
      else itens[e.key === "ArrowDown" ? Math.min(i + 1, itens.length - 1) : i - 1]?.focus();
    }
  });
  painel.addEventListener("click", (e) => {
    const alvo = e.target instanceof Element ? e.target : null;
    if (alvo?.closest("[data-limpar]")) {
      gravarRecentes([]);
      void desenhar();
      focarCampo();
      return;
    }
    const link = alvo?.closest<HTMLAnchorElement>("a.sug-linha");
    if (link?.hasAttribute("data-todos")) registrar(campo.value);
    else if (link && link.pathname === "/busca") registrar(new URL(link.href).searchParams.get("q") ?? "");
  });
  // Tab para fora do formulário também fecha.
  form.addEventListener("focusout", (e) => {
    if (e.relatedTarget instanceof Node && !form.contains(e.relatedTarget)) fechar();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!painel.hidden && e.target instanceof Node && !form.contains(e.target)) fechar();
  });
  form.addEventListener("submit", () => registrar(campo.value));
  window.addEventListener("scroll", medir, { passive: true });
  window.addEventListener("resize", medir);
  // Passar de celular para PC (ou o contrário) troca o jeito do painel: fecha.
  celular.addEventListener("change", fechar);
}

iniciar();
