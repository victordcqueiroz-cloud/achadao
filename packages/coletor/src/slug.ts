import { createHash } from "node:crypto";
import { slugificar, type Loja } from "@achadao/core";

const MAX = 80;

export function criarSlug(titulo: string, loja: Loja, idNaLoja: string): string {
  const hash = createHash("sha256").update(idNaLoja).digest("hex").slice(0, 6);
  const sufixo = `-${loja}-${hash}`;
  const base = slugificar(titulo)
    .slice(0, MAX - sufixo.length)
    .replace(/-+$/g, "");
  return base === "" ? sufixo.slice(1) : base + sufixo;
}
