import type { Loja } from "@achadao/core";
import type { OfertaPublicada, OfertaSalva, RepositorioOfertas } from "./repositorio";

const copiar = (o: OfertaSalva): OfertaSalva => ({
  ...o,
  selo: { ...o.selo },
  ultimaConferencia: new Date(o.ultimaConferencia),
  historico: o.historico.map((p) => ({ em: new Date(p.em), preco: p.preco })),
});

export class RepositorioMemoria implements RepositorioOfertas {
  private porId = new Map<string, OfertaSalva>();

  async listarPorLoja(loja: Loja): Promise<OfertaSalva[]> {
    return [...this.porId.values()].filter((o) => o.loja === loja).map(copiar);
  }

  async salvar(o: OfertaSalva): Promise<void> {
    // upsert por (loja, idNaLoja): reaproveita o id já existente
    const existente = [...this.porId.values()].find(
      (x) => x.loja === o.loja && x.idNaLoja === o.idNaLoja,
    );
    if (existente && existente.id !== o.id)
      throw new Error(
        `id ${o.id} difere do id existente ${existente.id} para (${o.loja}, ${o.idNaLoja})`,
      );
    this.porId.set(o.id, copiar(o));
  }

  async marcarIndisponivel(ids: string[], em: Date): Promise<void> {
    for (const id of ids) {
      const o = this.porId.get(id);
      if (o) this.porId.set(id, { ...o, disponivel: false, ultimaConferencia: new Date(em) });
    }
  }

  async listarPublicas(): Promise<OfertaPublicada[]> {
    return [...this.porId.values()].map((o) => {
      const { idNaLoja: _interno, ...publica } = copiar(o);
      return publica;
    });
  }
}
