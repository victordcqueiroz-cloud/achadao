/**
 * Botão "Compartilhar" da oferta (a[data-compartilhar]). Sem JavaScript, ou num aparelho sem compartilhamento nativo,
 * ele é o link do WhatsApp que veio no HTML. Com navigator.share, o clique abre o compartilhar do aparelho.
 * Um ouvinte só, no document: vale para a página da oferta e para a ficha rápida.
 */
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || typeof navigator.share !== "function") return;
  const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-compartilhar]") : null;
  if (!link) return;
  e.preventDefault();
  navigator.share({ title: link.dataset["titulo"] ?? document.title, url: link.dataset["url"] ?? location.href }).catch(() => {
    // a pessoa desistiu, ou o aparelho recusou: nada a fazer
  });
});
