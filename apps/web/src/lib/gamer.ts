/**
 * A busca da loja por "controle sem fio" ou "headset gamer" às vezes traz coisa que não é de jogo (enfeite de Natal, capa).
 * Na vitrine "Achados gamer" só entra o que o título mostra ser equipamento de jogo; a categoria continua com tudo.
 */
const TERMOS = [
  "gamer", "gaming", "game", "jogo", "headset", "fone", "mouse", "teclado", "controle", "joystick", "gamepad", "cadeira",
  "monitor", "console", "playstation", "ps4", "ps5", "xbox", "nintendo", "switch", "hdmi", "mousepad", "webcam", "microfone", "rgb",
];
const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const TERMOS_RE = new RegExp(`\\b(${TERMOS.join("|")})`, "u");

export function pareceGamer(titulo: string): boolean {
  return TERMOS_RE.test(normalizar(titulo));
}

/** Atalhos da vitrine gamer: cada um abre a busca já preenchida. */
export const ATALHOS_GAMER: readonly { rotulo: string; termo: string }[] = [
  { rotulo: "Cadeiras", termo: "cadeira gamer" },
  { rotulo: "Headset e fone", termo: "headset" },
  { rotulo: "Mouse e teclado", termo: "mouse" },
  { rotulo: "Controles", termo: "controle" },
  { rotulo: "Monitores", termo: "monitor" },
];
