const faixa = document.querySelector<HTMLElement>("[data-faixa]");
const botao = faixa?.querySelector<HTMLButtonElement>("button[data-pausar]");
if (faixa && botao) {
  faixa.classList.add("animada");
  botao.hidden = false;
  botao.addEventListener("click", () => {
    const pausada = botao.getAttribute("aria-pressed") !== "true";
    botao.setAttribute("aria-pressed", String(pausada));
    botao.textContent = pausada ? "Continuar" : "Pausar";
    faixa.classList.toggle("pausada", pausada);
  });
}
