import { readFileSync } from "node:fs";
import type { Snapshot } from "@achadao/dados";
import { emDemonstracao } from "../lib/demonstracao";
import { limparTitulo } from "../lib/titulo";
import bruto from "./snapshot.json";

// SNAPSHOT_PATH aponta o build para outro snapshot (usado nos testes, por exemplo com catálogo vazio).
const outro = process.env["SNAPSHOT_PATH"];
const lido: Snapshot = outro ? (JSON.parse(readFileSync(outro, "utf8")) as Snapshot) : (bruto as unknown as Snapshot);

/** O título vem da loja com emoji, colchetes e marcação: o site inteiro (cards, página da oferta, busca) usa a versão limpa. */
export const snapshot: Snapshot = { ...lido, ofertas: lido.ofertas.map((o) => ({ ...o, titulo: limparTitulo(o.titulo) })) };

/** Dados de exemplo: todas as páginas mostram o aviso, ficam fora dos buscadores e sem dados estruturados. */
export const demonstracao = emDemonstracao(snapshot);
