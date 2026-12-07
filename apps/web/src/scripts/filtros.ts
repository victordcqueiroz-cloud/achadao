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
    const ordem = form.querySelector<HTMLSelectElement>("select[name=ordem]")?.value;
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

  form.hidden = false;
  form.addEventListener("change", aplicar);
  form.addEventListener("submit", (e) => e.preventDefault());
  document.addEventListener(EVENTO, () => {
    if (marcado("favoritos")) aplicar();
  });
  aplicar();
}

iniciar();
