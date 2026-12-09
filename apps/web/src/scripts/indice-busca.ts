import type { ItemBusca } from "../lib/busca";

let indice: Promise<ItemBusca[]> | null = null;

/** Baixa /busca.json uma vez por página (painel e página /busca dividem o mesmo). Falha rejeita e NÃO fica guardada: a próxima chamada tenta de novo. */
export function carregarIndice(): Promise<ItemBusca[]> {
  indice ??= fetch("/busca.json")
    .then((r) => {
      if (!r.ok) throw new Error(`busca.json: ${r.status}`);
      return r.json() as Promise<ItemBusca[]>;
    })
    .catch((e: unknown) => {
      indice = null;
      throw e;
    });
  return indice;
}
