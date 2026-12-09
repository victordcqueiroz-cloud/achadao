import type { ItemBusca } from "../lib/busca";
import { criarCardLeve } from "./card-leve";
import { carregarIndice } from "./indice-busca";
import { iniciarInclinacao } from "./animacoes";
import { EVENTO, lerFavoritos, ligarFavoritos } from "./favoritos";
import "./segurar"; // segurar o card para salvar também vale nos cards montados aqui

async function iniciar(): Promise<void> {
  const titulo = document.querySelector<HTMLElement>("[data-salvos-titulo]");
  const resumo = document.querySelector<HTMLElement>("[data-salvos-resumo]");
  const lista = document.querySelector<HTMLElement>("[data-salvos-lista]");
  const vazio = document.querySelector<HTMLElement>("[data-salvos-vazio]");
  const vazioTitulo = document.querySelector<HTMLElement>("[data-salvos-vazio-titulo]");
  const vazioTexto = document.querySelector<HTMLElement>("[data-salvos-vazio-texto]");
  const tentar = document.querySelector<HTMLAnchorElement>("[data-salvos-tentar]");
  if (!titulo || !resumo || !lista || !vazio || !vazioTitulo || !vazioTexto) return;

  const mostrarVazio = (t: string, texto: string, comTentar = false): void => {
    vazioTitulo.textContent = t;
    vazioTexto.textContent = texto;
    if (tentar) tentar.hidden = !comTentar;
    vazio.hidden = false;
    lista.replaceChildren();
    resumo.textContent = "";
  };

  let indice: ItemBusca[];
  try {
    indice = await carregarIndice();
  } catch {
    // Falha de rede não é "nada salvo": diz o que houve e oferece tentar de novo.
    mostrarVazio("Não foi possível carregar as ofertas agora.", "Seus salvos continuam guardados neste aparelho. Tente de novo em instantes.", true);
    return;
  }
  const porSlug = new Map(indice.map((i) => [i.slug, i]));
  let primeira = true;

  const desenhar = (): void => {
    // O Set guarda na ordem em que foram salvos: o mais recente aparece primeiro.
    const salvos = [...lerFavoritos()].reverse();
    const itens = salvos.flatMap((s) => porSlug.get(s) ?? []);
    if (itens.length === 0) {
      if (salvos.length === 0) mostrarVazio("Nada salvo ainda", "Toque no coração de uma oferta, ou segure o card, para guardá-la aqui.");
      else mostrarVazio("As ofertas salvas saíram do site", "Elas não estão mais na lista de ofertas de hoje.");
      return;
    }
    // Se o coração que a pessoa apertou some com o card, o foco vai para o card que ocupa o lugar dele (ou para o título).
    const ativo = document.activeElement;
    const posicao = ativo && lista.contains(ativo) ? [...lista.children].findIndex((li) => li.contains(ativo)) : -1;

    vazio.hidden = true;
    const favoritos = lerFavoritos();
    lista.replaceChildren(...itens.map((item) => criarCardLeve(item, { favorito: favoritos.has(item.slug) })));
    ligarFavoritos(lista);
    resumo.textContent = `${itens.length} ${itens.length === 1 ? "oferta salva" : "ofertas salvas"}.`;
    if (primeira) iniciarInclinacao();
    primeira = false;

    if (posicao >= 0) {
      const alvo = lista.children[Math.min(posicao, lista.children.length - 1)]?.querySelector<HTMLElement>("button[data-favorito]");
      alvo?.focus();
    }
  };

  document.addEventListener(EVENTO, () => {
    const tinhaFoco = document.activeElement && lista.contains(document.activeElement);
    desenhar();
    if (!tinhaFoco) return;
    if (!lista.contains(document.activeElement)) titulo.focus();
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "achadao:favoritos") desenhar();
  });
  desenhar();
}

void iniciar();
