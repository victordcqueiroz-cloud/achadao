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
    frete: Number(li.dataset["frete"]),
    disponivel: li.dataset["disponivel"] === "true",
    vendedorOficial: li.dataset["oficial"] === "true",
    ultimaConferencia: li.dataset["ultimaConferencia"] ?? "",
    selo: { descontoReal: li.dataset["descontoReal"] === "" ? null : Number(li.dataset["descontoReal"]) },
  }));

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
  const deslizar = (): void => {
    if (!opcoes) return;
    const atual = rotuloMarcado();
    if (!opcoes.classList.contains("com-indicador")) {
      opcoes.classList.add("com-indicador", "sem-transicao");
      posicionar(anterior);
      void opcoes.offsetWidth; // fixa o ponto de partida antes de animar
      opcoes.classList.remove("sem-transicao");
    }
    posicionar(atual);
    anterior = atual;
  };
  form.addEventListener("change", (e) => {
    if ((e.target as HTMLElement | null)?.getAttribute("name") === "ordem") deslizar();
  });
  window.addEventListener("resize", () => {
    if (!opcoes?.classList.contains("com-indicador")) return;
    opcoes.classList.add("sem-transicao"); // reposiciona sem deslizar
    posicionar(rotuloMarcado());
    void opcoes.offsetWidth;
    opcoes.classList.remove("sem-transicao");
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
