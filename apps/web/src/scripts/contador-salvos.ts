import { EVENTO, lerFavoritos } from "./favoritos";

/** Mantém o número do link Salvos (na barra de baixo e no cabeçalho) igual à quantidade de favoritos do aparelho. */
function iniciar(): void {
  const contadores = document.querySelectorAll<HTMLElement>("[data-contador-salvos]");
  if (contadores.length === 0) return;
  let anterior = -1;
  const atualizar = (): void => {
    const n = lerFavoritos().size;
    for (const c of contadores) {
      const visivel = c.querySelector<HTMLElement>("[aria-hidden]");
      const leitor = c.querySelector<HTMLElement>(".so-leitor");
      if (visivel) visivel.textContent = n > 99 ? "99+" : String(n);
      if (leitor) leitor.textContent = `${n} ${n === 1 ? "salvo" : "salvos"}`;
      c.hidden = n === 0;
      if (anterior >= 0 && n > anterior) {
        c.classList.remove("pulo");
        void c.offsetWidth;
        c.classList.add("pulo");
      }
    }
    anterior = n;
  };
  for (const c of contadores) c.addEventListener("animationend", () => c.classList.remove("pulo"));
  document.addEventListener(EVENTO, atualizar);
  window.addEventListener("storage", (e) => {
    if (e.key === "achadao:favoritos") atualizar();
  });
  atualizar();
}

iniciar();
