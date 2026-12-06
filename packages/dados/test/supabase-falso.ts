/**
 * Dublê mínimo do cliente do Supabase (PostgREST) para testar o RepositorioSupabase sem rede.
 * Implementa só o que o repositório usa: select (com historico_precos embutido), eq, in, lt,
 * upsert(...).select().single(), insert, update e delete.
 */
type Linha = Record<string, unknown>;
type Filtro = (l: Linha) => boolean;

class Consulta implements PromiseLike<{ data: unknown; error: { message: string } | null }> {
  private filtros: Filtro[] = [];
  private op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  private valor: unknown;
  private onConflict: string[] = [];
  private unico = false;

  constructor(
    private readonly banco: BancoFalso,
    private readonly tabela: string,
  ) {}

  /** Depois de upsert/insert, select só escolhe as colunas devolvidas; a operação não muda. */
  select(_colunas?: string): this {
    return this;
  }
  insert(v: Linha | Linha[]): this {
    this.op = "insert";
    this.valor = v;
    return this;
  }
  upsert(v: Linha, opcoes: { onConflict: string }): this {
    this.op = "upsert";
    this.valor = v;
    this.onConflict = opcoes.onConflict.split(",");
    return this;
  }
  update(v: Linha): this {
    this.op = "update";
    this.valor = v;
    return this;
  }
  delete(): this {
    this.op = "delete";
    return this;
  }
  eq(c: string, v: unknown): this {
    this.filtros.push((l) => l[c] === v);
    return this;
  }
  in(c: string, vs: unknown[]): this {
    this.filtros.push((l) => vs.includes(l[c]));
    return this;
  }
  lt(c: string, v: string): this {
    this.filtros.push((l) => new Date(String(l[c])).getTime() < new Date(v).getTime());
    return this;
  }
  single(): this {
    this.unico = true;
    return this;
  }

  private executar(): unknown {
    const linhas = this.banco.tabelas[this.tabela]!;
    const passa = (l: Linha) => this.filtros.every((f) => f(l));
    switch (this.op) {
      case "insert":
        for (const v of [this.valor as Linha | Linha[]].flat()) linhas.push({ id: this.banco.proximoId(), ...v });
        return null;
      case "upsert": {
        const v = this.valor as Linha;
        const existente = linhas.find((l) => this.onConflict.every((c) => l[c] === v[c]));
        // como no Postgres, o upsert mantém a PK da linha existente se o id enviado for igual; se for outro, viraria outra linha
        if (existente) Object.assign(existente, v);
        else linhas.push({ ...v });
        const r = existente ?? linhas.at(-1)!;
        return this.unico ? { id: r["id"] } : [{ id: r["id"] }];
      }
      case "update":
        for (const l of linhas.filter(passa)) Object.assign(l, this.valor as Linha);
        return null;
      case "delete": {
        const ficam = linhas.filter((l) => !passa(l));
        this.banco.tabelas[this.tabela] = ficam;
        return null;
      }
      case "select": {
        const achadas = linhas.filter(passa).map((l) => ({ ...l }));
        if (this.tabela === "ofertas")
          for (const o of achadas)
            o["historico_precos"] = this.banco.tabelas["historico_precos"]!
              .filter((h) => h["oferta_id"] === o["id"])
              .map((h) => ({ preco: String(h["preco"]), em: h["em"] }));
        return achadas;
      }
    }
  }

  then<R1, R2>(
    ok?: ((v: { data: unknown; error: { message: string } | null }) => R1 | PromiseLike<R1>) | null,
    falha?: ((e: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return Promise.resolve()
      .then(() => ({ data: this.executar(), error: null }))
      .then(ok, falha);
  }
}

export class BancoFalso {
  tabelas: Record<string, Linha[]> = { ofertas: [], historico_precos: [] };
  private id = 0;
  proximoId(): number {
    return ++this.id;
  }
  from(tabela: string): Consulta {
    return new Consulta(this, tabela);
  }
}
