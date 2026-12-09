import type { ItemBusca } from "../lib/busca";
import { formatarPreco } from "../lib/formato";
import { carregarIndice } from "./indice-busca";
import { lerVistos, limparVistos } from "./vistos";

const CHAVE_TEMA = "achadao:tema";
type Tema = "auto" | "claro" | "escuro";

// ---------- Tema ----------

function temaSalvo(): Tema {
  try {
    const t = localStorage.getItem(CHAVE_TEMA);
    return t === "claro" || t === "escuro" ? t : "auto";
  } catch {
    return "auto";
  }
}

function aplicarTema(tema: Tema): void {
  if (tema === "auto") document.documentElement.removeAttribute("data-tema");
  else document.documentElement.setAttribute("data-tema", tema);
}

function iniciarTema(): void {
  const botoes = [...document.querySelectorAll<HTMLButtonElement>("[data-tema-opcao]")];
  if (botoes.length === 0) return;
  const marcar = (tema: Tema): void => {
    for (const b of botoes) b.setAttribute("aria-pressed", String(b.dataset["temaOpcao"] === tema));
  };
  // O /tema.js já aplicou o tema salvo antes da pintura; aqui só reflete nos botões.
  marcar(temaSalvo());
  for (const b of botoes) {
    b.addEventListener("click", () => {
      const escolha = b.dataset["temaOpcao"];
      const tema: Tema = escolha === "claro" || escolha === "escuro" ? escolha : "auto";
      aplicarTema(tema);
      marcar(tema);
      try {
        localStorage.setItem(CHAVE_TEMA, tema);
      } catch {
        // Armazenamento bloqueado: o tema vale só até recarregar.
      }
    });
  }
}

// ---------- Vistos recentemente ----------

function linhaVisto(item: ItemBusca): HTMLLIElement {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.className = "vi";
  a.href = `/oferta/${encodeURIComponent(item.slug)}`;
  if (item.imagem) {
    const img = document.createElement("img");
    img.className = "vi-foto";
    img.src = item.imagem;
    img.alt = "";
    img.width = 64;
    img.height = 64;
    img.loading = "lazy";
    a.append(img);
  } else {
    const vazio = document.createElement("span");
    vazio.className = "vi-foto";
    vazio.setAttribute("aria-hidden", "true");
    a.append(vazio);
  }
  const texto = document.createElement("span");
  const nome = document.createElement("span");
  nome.className = "vi-nome";
  nome.textContent = item.titulo;
  const preco = document.createElement("span");
  preco.className = "vi-preco";
  preco.textContent = item.disponivel ? formatarPreco(item.preco) : "Esgotado";
  texto.append(nome, preco);
  a.append(texto);
  li.append(a);
  return li;
}

async function iniciarVistos(): Promise<void> {
  const lista = document.querySelector<HTMLElement>("[data-vistos-lista]");
  const vazio = document.querySelector<HTMLElement>("[data-vistos-vazio]");
  const erro = document.querySelector<HTMLElement>("[data-vistos-erro]");
  const limpar = document.querySelector<HTMLButtonElement>("[data-vistos-limpar]");
  if (!lista || !vazio || !erro || !limpar) return;

  const slugs = lerVistos();
  if (slugs.length === 0) {
    vazio.hidden = false;
    return;
  }
  limpar.hidden = false;
  limpar.addEventListener("click", () => {
    if (!limparVistos()) return;
    lista.replaceChildren();
    limpar.hidden = true;
    erro.hidden = true;
    vazio.hidden = false;
  });

  let indice: ItemBusca[];
  try {
    indice = await carregarIndice();
  } catch {
    erro.hidden = false;
    return;
  }
  // "Limpar" pode ter sido apertado enquanto o índice carregava: confere de novo antes de desenhar.
  const atuais = lerVistos();
  if (atuais.length === 0) return;
  const porSlug = new Map(indice.map((i) => [i.slug, i]));
  // Ofertas que saíram do site ficam de fora da lista; o histórico guarda só o endereço.
  lista.replaceChildren(...atuais.flatMap((s) => porSlug.get(s) ?? []).map(linhaVisto));
  if (lista.children.length === 0) {
    limpar.hidden = true;
    vazio.hidden = false;
  }
}

iniciarTema();
void iniciarVistos();
