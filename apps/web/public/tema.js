/* Aplica o tema salvo antes da primeira pintura (carregado no <head>, sem defer, para não piscar). */
(function () {
  try {
    var t = localStorage.getItem("achadao:tema");
    if (t === "claro" || t === "escuro") document.documentElement.setAttribute("data-tema", t);
  } catch (e) {
    // Armazenamento bloqueado (ex.: Safari privado): fica no tema automático.
  }
})();
