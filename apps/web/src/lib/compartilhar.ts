/** Link do WhatsApp com o título e o endereço da oferta (o que aparece quando o aparelho não tem compartilhamento nativo). */
export function linkWhatsApp(titulo: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${titulo} ${url}`)}`;
}
