const faixa = document.querySelector<HTMLElement>("[data-faixa]");
const botao = faixa?.querySelector<HTMLButtonElement>("button[data-pausar]");
const janela = faixa?.querySelector<HTMLElement>(".janela");
// Com movimento reduzido a faixa já é uma lista parada e rolável: sem animação, sem botão.
const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (faixa && botao && janela && !reduzido) {
  faixa.classList.add("animada");
  botao.hidden = false;
  botao.addEventListener("click", () => {
    const pausada = botao.getAttribute("aria-pressed") !== "true";
    botao.setAttribute("aria-pressed", String(pausada));
    faixa.classList.toggle("pausada", pausada);
  });
  janela.addEventListener("focusin", (e) => {
    faixa.classList.add("foco");
    (e.target as HTMLElement).scrollIntoView({ inline: "nearest", block: "nearest" });
  });
  faixa.addEventListener("focusout", (e) => {
    if (!faixa.contains(e.relatedTarget as Node | null)) faixa.classList.remove("foco");
  });
}
