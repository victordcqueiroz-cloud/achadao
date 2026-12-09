/**
 * Setas dos trilhos horizontais (Vitrine com variante "trilho").
 * No HTML os botões nascem com `hidden`: sem JavaScript o trilho rola pelo scroll e não sobra botão morto.
 * Aqui eles aparecem (o CSS só os mostra de 64rem em diante) e rolam 80% da largura visível.
 */
const FRACAO = 0.8;

function ligar(secao: HTMLElement): void {
  const trilho = secao.querySelector<HTMLElement>("[data-trilho]");
  const anterior = secao.querySelector<HTMLButtonElement>("[data-trilho-anterior]");
  const proximo = secao.querySelector<HTMLButtonElement>("[data-trilho-proximo]");
  if (!trilho || !anterior || !proximo) return;

  const atualizar = (): void => {
    const transborda = trilho.scrollWidth > trilho.clientWidth + 1;
    // Sem o que rolar, nenhuma seta: dois botões mortos só atrapalham.
    anterior.hidden = !transborda;
    proximo.hidden = !transborda;
    if (!transborda) return;
    const noInicio = trilho.scrollLeft <= 1;
    const noFim = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 1;
    const tinhaFoco = document.activeElement;
    anterior.disabled = noInicio;
    proximo.disabled = noFim;
    // Desabilitar o botão com foco o perderia: com os dois estados já atualizados, o foco passa para a outra seta.
    if (tinhaFoco === anterior && noInicio && !noFim) proximo.focus();
    else if (tinhaFoco === proximo && noFim && !noInicio) anterior.focus();
  };
  const rolar = (sentido: 1 | -1): void => {
    // Movimento reduzido: pula direto, sem rolagem suave.
    const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    trilho.scrollBy({ left: sentido * trilho.clientWidth * FRACAO, behavior: reduzido ? "auto" : "smooth" });
  };

  anterior.addEventListener("click", () => rolar(-1));
  proximo.addEventListener("click", () => rolar(1));
  trilho.addEventListener("scroll", atualizar, { passive: true });
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(atualizar).observe(trilho);
  else addEventListener("resize", atualizar);
  // O ResizeObserver não vê cards que entram ou saem do trilho.
  if (typeof MutationObserver !== "undefined") new MutationObserver(atualizar).observe(trilho, { childList: true });
  atualizar();
}

document.querySelectorAll<HTMLElement>("[data-vitrine]").forEach(ligar);
