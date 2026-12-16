/**
 * Limpa o título que vem da loja para mostrar no site: sem emoji, sem marcação (**, __), sem etiquetas entre
 * colchetes ([sour], 【Oferta】), sem pontuação solta no começo ou no fim e sem espaços repetidos.
 * Título todo em maiúsculas vira só a primeira letra maiúscula (siglas curtas, como SSD ou 4K, continuam).
 * Nunca devolve vazio: se a limpeza apagar tudo, fica o título original sem espaços extras.
 */
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{1F3FB}-\u{1F3FF}]/gu;
const COLCHETES = /\[[^\]]{0,30}\]|【[^】]{0,30}】|〖[^〗]{0,30}〗/g;
const MARCACAO = /\*{1,}|_{2,}|~{2,}|#{2,}/g;
const SOLTA_INICIO = /^[\s,.;:|/\\\-–—•·*+!?]+/u;
const SOLTA_FIM = /[\s,;:|/\\\-–—•·*+]+$/u;

// Siglas comuns nos títulos das lojas: continuam em maiúsculas quando o título vira frase.
const SIGLAS = new Set(["RGB", "USB", "SSD", "HD", "HDD", "HDMI", "LED", "LCD", "TV", "PC", "CPU", "GPU", "RAM", "NFC", "GPS", "DPI", "GB", "TB", "MB", "UV", "FPS", "VGA", "IP", "WIFI", "ANC", "TWS", "PS4", "PS5", "XBOX"]);

function frase(texto: string): string {
  const letras = texto.replace(/[^\p{L}]/gu, "");
  if (letras.length < 8) return texto;
  const maiusculas = letras.replace(/[^\p{Lu}]/gu, "").length;
  if (maiusculas / letras.length < 0.8) {
    // Título misto com palavras gritadas ("CADEIRA GAMER Com Almofadas"): cada palavra toda em maiúsculas vira Capitalizada.
    return texto
      .split(" ")
      .map((palavra) => {
        const so = palavra.replace(/[^\p{L}]/gu, "");
        if (so.length < 4 || /\d/.test(palavra) || so !== so.toLocaleUpperCase("pt-BR") || SIGLAS.has(so)) return palavra;
        const minuscula = palavra.toLocaleLowerCase("pt-BR");
        return minuscula.charAt(0).toLocaleUpperCase("pt-BR") + minuscula.slice(1);
      })
      .join(" ");
  }
  return texto
    .split(" ")
    .map((palavra, i) => {
      // Siglas e medidas (SSD, 4K, USB-C, 7200DPI) ficam como estão.
      if (/\d/.test(palavra) || palavra.split(/[-/]/).some((parte) => SIGLAS.has(parte.replace(/[^\p{L}\d]/gu, "")))) return palavra;
      const minuscula = palavra.toLocaleLowerCase("pt-BR");
      return i === 0 ? minuscula.charAt(0).toLocaleUpperCase("pt-BR") + minuscula.slice(1) : minuscula;
    })
    .join(" ");
}

export function limparTitulo(original: string): string {
  const limpo = original
    .replace(EMOJI, " ")
    .replace(COLCHETES, " ")
    .replace(MARCACAO, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;:])(?=\S)/g, "$1 ")
    .replace(/([,;:!?.])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .replace(SOLTA_INICIO, "")
    .replace(SOLTA_FIM, "")
    .trim();
  return limpo.length >= 3 ? frase(limpo) : original.replace(/\s+/g, " ").trim();
}
