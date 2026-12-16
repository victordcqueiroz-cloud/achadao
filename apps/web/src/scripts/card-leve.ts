import type { ItemBusca } from "../lib/busca";
import { descreverFrete, formatarPreco } from "../lib/formato";
import { tracosDaCategoria } from "../lib/sem-foto";

const SVG_NS = "http://www.w3.org/2000/svg";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function svg(largura: number, atributos: Record<string, string>, caminhos: { d: string; atributos?: Record<string, string> }[]): SVGSVGElement {
  const s = document.createElementNS(SVG_NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", String(largura));
  s.setAttribute("height", String(largura));
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  for (const [k, v] of Object.entries(atributos)) s.setAttribute(k, v);
  for (const c of caminhos) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", c.d);
    for (const [k, v] of Object.entries(c.atributos ?? {})) p.setAttribute(k, v);
    s.append(p);
  }
  return s;
}

const TRACO = { fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" };

/** Ícone do selo (mesmos desenhos do Selo.astro). */
function iconeSelo(variante: string): SVGSVGElement {
  const s =
    variante === "maquiado"
      ? svg(20, {}, [{ d: "M12 3 2 21h20L12 3Z", atributos: TRACO }, { d: "M12 10v5M12 18v.5", atributos: TRACO }])
      : variante === "formacao"
        ? svg(20, {}, [{ d: "M12 3.5l2.1 5.4 5.4 2.1-5.4 2.1L12 18.5l-2.1-5.4L4.5 11l5.4-2.1z", atributos: { fill: "currentColor" } }])
        : variante === "bom"
          ? svg(20, {}, [{ d: "m7.5 12.5 3 3 6-6.5", atributos: TRACO }])
          : svg(20, {}, [{ d: "M8 12h8", atributos: TRACO }]);
  if (variante !== "maquiado" && variante !== "formacao") {
    const c = document.createElementNS(SVG_NS, "circle");
    for (const [k, v] of Object.entries({ cx: "12", cy: "12", r: "9", ...TRACO })) c.setAttribute(k, v);
    s.prepend(c);
  }
  s.setAttribute("class", "icone");
  return s;
}

function semFoto(item: ItemBusca): HTMLDivElement {
  const caixa = el("div", "sem-foto");
  caixa.append(
    svg(32, {}, tracosDaCategoria(item.categoriaSlug).map((d) => ({ d, atributos: { ...TRACO, "stroke-width": "1.5" } }))),
    el("span", undefined, item.categoria),
  );
  return caixa;
}

/**
 * Monta no navegador o mesmo card do CardOferta.astro (mesmas classes, do estilos/card.css), só com DOM e textContent:
 * nada que venha do JSON ou da URL passa por innerHTML. O coração começa escondido e `ligarFavoritos` o liga.
 */
export function criarCardLeve(item: ItemBusca, opcoes: { favorito?: boolean } = {}): HTMLLIElement {
  const li = el("li");
  const card = el("article", "card");

  const foto = el("div", item.imagem ? "foto" : "foto vazia");
  if (item.imagem) {
    const img = el("img");
    img.src = item.imagem;
    img.alt = "";
    img.width = 320;
    img.height = 240;
    img.loading = "lazy";
    img.decoding = "async";
    foto.append(img);
  } else foto.append(semFoto(item));

  const corpo = el("div", "corpo");
  const titulo = el("h3", "titulo");
  const link = el("a", undefined, item.titulo);
  link.href = `/oferta/${encodeURIComponent(item.slug)}`;
  titulo.append(link);

  const etiqueta = el("div", "etiqueta");
  if (item.disponivel) {
    const preco = el("p", "preco");
    const valor = formatarPreco(item.preco);
    const numero = el("span", "numero", valor);
    numero.setAttribute("aria-hidden", "true");
    numero.dataset["reserva"] = valor.replace(/\d/g, "0");
    preco.append(el("span", "so-leitor", valor), numero);
    const selo = el("p", `selo selo-${item.seloVariante}`);
    selo.title = item.seloTexto;
    const curto = el("span", "selo-curto", item.seloCurto);
    curto.setAttribute("aria-hidden", "true");
    selo.append(iconeSelo(item.seloVariante), el("span", "so-leitor", item.seloTexto), curto);
    etiqueta.append(preco, selo);
    if (item.precoDe !== null) {
      const anuncio = el("p", "anuncio");
      anuncio.append("A loja anuncia de ", el("s", undefined, formatarPreco(item.precoDe)));
      etiqueta.append(anuncio);
    }
  } else {
    etiqueta.append(el("p", "esgotado", "Esgotado"), el("p", "ultimo", `Último preço registrado: ${formatarPreco(item.preco)}`));
  }

  const ver = el("span", "ver");
  ver.setAttribute("aria-hidden", "true");
  ver.append("Ver oferta ", el("span", "seta", "→"));
  corpo.append(titulo, etiqueta, el("p", "meta", item.frete === null ? item.loja : `${item.loja} · ${descreverFrete(item.frete)}`), ver);

  const fav = el("button", "fav");
  fav.type = "button";
  fav.dataset["favorito"] = item.slug;
  fav.setAttribute("aria-pressed", String(opcoes.favorito === true));
  fav.hidden = true;
  fav.append(
    el("span", "so-leitor", `Favoritar ${item.titulo}`),
    svg(24, { "stroke-linejoin": "round" }, [
      { d: "M12 20.5s-8-4.8-8-10.6A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 8 2.5c0 5.8-8 10.6-8 10.6Z", atributos: { stroke: "currentColor", "stroke-width": "2", "stroke-linejoin": "round" } },
    ]),
  );

  card.append(foto, corpo, fav);
  li.append(card);
  return li;
}
