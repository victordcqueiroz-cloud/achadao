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
    anterior.disabled = trilho.scrollLeft <= 1;
    proximo.disabled = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 1;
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
  anterior.hidden = false;
  proximo.hidden = false;
  atualizar();
}

document.querySelectorAll<HTMLElement>("[data-vitrine]").forEach(ligar);
