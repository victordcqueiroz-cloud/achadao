/** Abaixo de 64rem a linha do logo se recolhe ao rolar e só a busca fica fixa no topo (o CSS decide o efeito da classe). */
const LIMITE_PX = 40;

function iniciar(): void {
  const topo = document.querySelector<HTMLElement>("header.topo");
  if (!topo) return;
  let esperando = false;
  const atualizar = (): void => {
    esperando = false;
    topo.classList.toggle("recolhido", window.scrollY > LIMITE_PX);
  };
  window.addEventListener(
    "scroll",
    () => {
      if (esperando) return;
      esperando = true;
      requestAnimationFrame(atualizar);
    },
    { passive: true },
  );
  atualizar();
}

iniciar();
