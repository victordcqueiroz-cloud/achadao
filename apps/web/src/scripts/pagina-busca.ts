import { buscar, type ItemBusca } from "../lib/busca";
import { criarCardLeve } from "./card-leve";
import { carregarIndice } from "./indice-busca";
import { iniciarInclinacao } from "./animacoes";
import { lerFavoritos, ligarFavoritos } from "./favoritos";
import "./segurar"; // segurar o card para salvar também vale nos cards montados aqui

const MAX_CARDS = 60;

async function iniciar(): Promise<void> {
  const titulo = document.querySelector<HTMLElement>("[data-busca-titulo]");
  const resumo = document.querySelector<HTMLElement>("[data-busca-resumo]");
  const lista = document.querySelector<HTMLElement>("[data-busca-lista]");
  const vazio = document.querySelector<HTMLElement>("[data-busca-vazio]");
  const vazioTexto = document.querySelector<HTMLElement>("[data-busca-vazio-texto]");
  const tentar = document.querySelector<HTMLAnchorElement>("[data-busca-tentar]");
  if (!titulo || !resumo || !lista || !vazio || !vazioTexto) return;

  // O texto vem da URL: só textContent e value, nunca innerHTML.
  const termo = (new URLSearchParams(location.search).get("q") ?? "").trim();
  const campo = document.querySelector<HTMLInputElement>("form[data-busca] input[name=q]");
  if (campo) campo.value = termo;

  if (termo === "") {
    vazioTexto.textContent = "Digite o que você procura no campo de busca, ou escolha uma categoria.";
    vazio.hidden = false;
    return;
  }
  titulo.textContent = `Resultados para "${termo}"`;

  let indice: ItemBusca[];
  try {
    indice = await carregarIndice();
  } catch {
    // Falha de rede não é "nenhuma oferta": diz o que houve e oferece tentar de novo na mesma URL.
    vazioTexto.textContent = "Não foi possível carregar as ofertas agora. Tente de novo.";
    if (tentar) {
      tentar.href = location.href;
      tentar.hidden = false;
    }
    vazio.hidden = false;
    return;
  }

  const achados = buscar(indice, termo);
  if (achados.length === 0) {
    vazioTexto.textContent = `Nenhuma oferta para "${termo}". Veja as categorias ou tente outra palavra.`;
    vazio.hidden = false;
    return;
  }
  const favoritos = lerFavoritos();
  lista.replaceChildren(...achados.slice(0, MAX_CARDS).map((item) => criarCardLeve(item, { favorito: favoritos.has(item.slug) })));
  ligarFavoritos(lista);
  iniciarInclinacao();
  resumo.textContent =
    achados.length > MAX_CARDS
      ? `${achados.length} resultados, mostrando os ${MAX_CARDS} primeiros.`
      : `${achados.length} ${achados.length === 1 ? "resultado" : "resultados"}.`;
}

void iniciar();
