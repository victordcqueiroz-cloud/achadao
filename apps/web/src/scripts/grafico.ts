type Dia = { x: number; y: number; t: string };

/** Liga o balão de cada gráfico de preço dentro de `raiz`. Pode ser chamada de novo em conteúdo inserido depois. */
export function ligarGraficos(raiz: ParentNode = document): void {
  for (const fig of raiz.querySelectorAll<HTMLElement>("[data-grafico]:not([data-ligado])")) {
    const svg = fig.querySelector("svg");
    const balao = fig.querySelector("[data-balao]");
    if (!svg || !balao) continue;
    let dias: Dia[];
    try {
      dias = JSON.parse(fig.dataset.dias ?? "[]") as Dia[];
    } catch {
      continue;
    }
    if (dias.length === 0) continue;
    fig.dataset.ligado = "";
    const [linha, ponto, caixa, texto] = Array.from(balao.children) as SVGElement[];
    if (!linha || !ponto || !caixa || !texto) continue;
    const largura = Number(fig.dataset.largura) || 600;
    const minX = dias[0]!.x;
    const maxX = dias.at(-1)!.x;
    fig.querySelector<HTMLElement>("[data-dica]")?.removeAttribute("hidden");

    const mostrar = (e: PointerEvent): void => {
      const r = svg.getBoundingClientRect();
      const vx = ((e.clientX - r.left) / r.width) * largura;
      const d = dias.reduce((a, b) => (Math.abs(b.x - vx) < Math.abs(a.x - vx) ? b : a));
      linha.setAttribute("x1", String(d.x));
      linha.setAttribute("x2", String(d.x));
      ponto.setAttribute("cx", String(d.x));
      ponto.setAttribute("cy", String(d.y));
      texto.textContent = d.t;
      const w = (texto as unknown as SVGTextContentElement).getComputedTextLength() + 16;
      const rx = Math.max(minX, Math.min(maxX - w, d.x - w / 2));
      const ry = Math.max(0, d.y - 38);
      caixa.setAttribute("x", String(rx));
      caixa.setAttribute("y", String(ry));
      caixa.setAttribute("width", String(w));
      texto.setAttribute("x", String(rx + 8));
      texto.setAttribute("y", String(ry + 18));
      balao.setAttribute("visibility", "visible");
    };
    svg.addEventListener("pointermove", mostrar);
    svg.addEventListener("pointerdown", mostrar);
    const esconder = (): void => balao.setAttribute("visibility", "hidden");
    // Mouse: some ao sair. Toque/caneta: o navegador dispara pointerleave logo após levantar o dedo, então só some ao tocar fora.
    svg.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") esconder();
    });
  }
}

// Um ouvinte só no document para todos os gráficos (inclusive os que a ficha insere e descarta a cada abertura):
// tocar fora de um gráfico esconde o balão dele. Nada fica preso a gráficos que já saíram da página.
document.addEventListener("pointerdown", (e) => {
  for (const balao of document.querySelectorAll("[data-grafico][data-ligado] [data-balao]")) {
    const svg = balao.closest("svg");
    if (svg && !svg.contains(e.target as Node)) balao.setAttribute("visibility", "hidden");
  }
});

ligarGraficos();
