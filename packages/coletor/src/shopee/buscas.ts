import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Busca = { categoria: string; palavra: string; limite: number };

/** `coletor/buscas-shopee.json`, na raiz do repositório. */
export const CAMINHO_BUSCAS_PADRAO = fileURLToPath(new URL("../../../../coletor/buscas-shopee.json", import.meta.url));

const LIMITE_MAXIMO = 50;

export function validarBuscas(entrada: unknown): Busca[] {
  if (!Array.isArray(entrada) || entrada.length === 0) throw new Error("buscas da Shopee: esperava uma lista com pelo menos uma busca");
  return entrada.map((item: unknown, i) => {
    const b = (item ?? {}) as Record<string, unknown>;
    const { categoria, palavra, limite } = b;
    if (typeof categoria !== "string" || categoria.trim() === "") throw new Error(`buscas da Shopee: item ${i} sem categoria`);
    if (typeof palavra !== "string" || palavra.trim() === "") throw new Error(`buscas da Shopee: item ${i} sem palavra`);
    if (typeof limite !== "number" || !Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO)
      throw new Error(`buscas da Shopee: item ${i} com limite fora de 1 a ${LIMITE_MAXIMO}`);
    return { categoria: categoria.trim(), palavra: palavra.trim(), limite };
  });
}

export function carregarBuscas(caminho: string = CAMINHO_BUSCAS_PADRAO): Busca[] {
  let texto: string;
  try {
    texto = readFileSync(caminho, "utf8");
  } catch {
    throw new Error("buscas da Shopee: não consegui ler o arquivo de buscas");
  }
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new Error("buscas da Shopee: o arquivo de buscas não é JSON válido");
  }
  return validarBuscas(json);
}
