const URL_PADRAO = "https://achadao.pages.dev";

/**
 * Endereço público do site, lido de SITE_URL na hora do build (padrão: o *.pages.dev).
 * Precisa ser https e só a origem (sem caminho), porque é a base das URLs canônicas e do sitemap.
 */
export function urlDoSite(valor: string | undefined): string {
  const bruto = valor?.trim();
  if (!bruto) return URL_PADRAO;
  let url: URL;
  try {
    url = new URL(bruto);
  } catch {
    throw new Error(`SITE_URL inválida: "${bruto}". Use algo como https://achadao.com.br`);
  }
  if (url.protocol !== "https:") throw new Error(`SITE_URL precisa começar com https:// (recebido "${bruto}")`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`SITE_URL deve ser só o endereço, sem caminho (recebido "${bruto}")`);
  return url.origin;
}

// globalThis.process: este módulo também pode ser carregado fora do Node (no navegador não há process).
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

export const SITE = { nome: "Achadão", url: urlDoSite(env?.["SITE_URL"]) } as const;
