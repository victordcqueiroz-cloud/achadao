import { filtrarOrdenar, type Filtravel, type FiltrosOfertas } from "../lib/filtrar";
import { EVENTO, lerFavoritos } from "./favoritos";

type Card = Filtravel & { li: HTMLElement; slug: string };

function iniciar(): void {
  const form = document.querySelector<HTMLFormElement>("form[data-filtros]");
  const lista = document.querySelector<HTMLElement>("[data-lista]");
  if (!form || !lista) return;

  const cards: Card[] = [...lista.querySelectorAll<HTMLElement>("li[data-oferta]")].map((li) => ({
    li,
    slug: li.dataset["oferta"] ?? "",
    preco: Number(li.dataset["preco"]),
    frete: li.dataset["frete"] === undefined ? null : Number(li.dataset["frete"]), // sem atributo = frete desconhecido
    disponivel: li.dataset["disponivel"] === "true",
    vendedorOficial: li.dataset["oficial"] === "true",
    ultimaConferencia: li.dataset["ultimaConferencia"] ?? "",
    selo: { descontoReal: li.dataset["descontoReal"] === "" ? null : Number(li.dataset["descontoReal"]) },
  }));

  // A entrada (card-pop) roda uma vez: reordenar/esconder reanexa os <li> e a reiniciaria em todos.
  const jaEntrou = (c: Card): void => c.li.querySelector(".card")?.classList.add("entrou");
  for (const c of cards) {
    const el = c.li.querySelector<HTMLElement>(".card");
    el?.addEventListener("animationend", (e) => {
      if (e.target === el) jaEntrou(c);
    });
  }

  const marcado = (nome: string) => form.querySelector<HTMLInputElement>(`input[name="${nome}"]`)?.checked ?? false;
  const status = form.querySelector<HTMLElement>("[data-status]");
  const vazio = document.querySelector<HTMLElement>("[data-sem-resultado]");

  const aplicar = (): void => {
    const ordem = form.querySelector<HTMLInputElement>("input[name=ordem]:checked")?.value;
    const f: FiltrosOfertas = {
      freteGratis: marcado("freteGratis"),
      oficial: marcado("oficial"),
      esconderEsgotados: marcado("esconderEsgotados"),
      ordem: ordem === "menor" || ordem === "recente" ? ordem : "real",
    };
    for (const c of cards) {
      // Entrada já terminada (sem animação ativa): não deixa repetir.
      if (c.li.querySelector(".card")?.getAnimations().length === 0) jaEntrou(c);
    }
    const favoritos = marcado("favoritos") ? lerFavoritos() : null;
    const visiveis = filtrarOrdenar(cards, f).filter((c) => !favoritos || favoritos.has(c.slug));
    const mostrar = new Set(visiveis);
    for (const c of cards) c.li.hidden = !mostrar.has(c);
    for (const c of visiveis) lista.append(c.li); // reordena os mesmos elementos, sem recriar nada
    if (status) status.textContent = `${visiveis.length} ${visiveis.length === 1 ? "oferta" : "ofertas"}`;
    if (vazio) vazio.hidden = visiveis.length > 0;
  };

  // Indicador deslizante da ordem. No carregamento nada é escrito (sem atributo style): o rótulo
  // marcado já tem fundo amarelo pelo CSS (:has(:checked)). Na primeira troca o indicador nasce
  // sobre o rótulo antigo e então desliza até o novo; --ix/--iy/--iw vão por CSSOM.
  const opcoes = form.querySelector<HTMLElement>("[data-opcoes]");
  const rotuloMarcado = () => form.querySelector<HTMLInputElement>("input[name=ordem]:checked")?.closest("label") ?? null;
  const posicionar = (rotulo: HTMLElement | null): void => {
    if (!opcoes || !rotulo) return;
    opcoes.style.setProperty("--ix", `${rotulo.offsetLeft}px`);
    opcoes.style.setProperty("--iy", `${rotulo.offsetTop}px`);
    opcoes.style.setProperty("--iw", `${rotulo.offsetWidth}px`);
  };
  let anterior = rotuloMarcado();
  let trocou = false; // só depois da primeira troca o indicador entra (nada de style no carregamento)
  // O indicador só faz sentido numa linha só: se os rótulos quebram, a trilha 999px viraria um bloco
  // em volta de todas as linhas e o indicador pularia entre elas. Aí ficam as pílulas estáticas (:has).
  const emUmaLinha = (): boolean => {
    const rotulos = [...(opcoes?.querySelectorAll<HTMLElement>("label") ?? [])];
    return rotulos.length > 0 && rotulos.every((r) => r.offsetTop === rotulos[0]?.offsetTop);
  };
  const semAnimar = (fn: () => void): void => {
    if (!opcoes) return;
    opcoes.classList.add("sem-transicao");
    fn();
    void opcoes.offsetWidth; // fixa o ponto de partida antes de animar
    opcoes.classList.remove("sem-transicao");
  };
  const deslizar = (): void => {
    if (!opcoes) return;
    const atual = rotuloMarcado();
    trocou = true;
    if (!emUmaLinha()) {
      opcoes.classList.remove("com-indicador");
    } else if (!opcoes.classList.contains("com-indicador")) {
      opcoes.classList.add("com-indicador");
      semAnimar(() => posicionar(anterior)); // nasce sobre o rótulo antigo e então desliza
      posicionar(atual);
    } else {
      posicionar(atual);
    }
    anterior = atual;
  };
  form.addEventListener("change", (e) => {
    if ((e.target as HTMLElement | null)?.getAttribute("name") === "ordem") deslizar();
  });
  window.addEventListener("resize", () => {
    if (!opcoes || !trocou) return;
    const ativo = opcoes.classList.contains("com-indicador");
    if (!emUmaLinha()) {
      // Quebrou em mais de uma linha: volta às pílulas estáticas.
      opcoes.classList.remove("com-indicador");
    } else if (!ativo) {
      opcoes.classList.add("com-indicador");
      semAnimar(() => posicionar(rotuloMarcado())); // volta a caber: reposiciona sem deslizar
    } else {
      semAnimar(() => posicionar(rotuloMarcado()));
    }
    anterior = rotuloMarcado();
  });

  form.hidden = false;
  form.addEventListener("change", aplicar);
  form.addEventListener("submit", (e) => e.preventDefault());
  document.addEventListener(EVENTO, () => {
    if (marcado("favoritos")) aplicar();
  });
  aplicar();
}

iniciar();
