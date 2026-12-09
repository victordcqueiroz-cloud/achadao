import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Loja, MotivoMaquiado, PontoPreco } from "@achadao/core";
import type { OfertaPublicada, OfertaSalva, RepositorioOfertas } from "./repositorio";

type LinhaHistorico = { preco: number | string; em: string };
type LinhaPublica = {
  id: string;
  slug: string;
  loja: Loja;
  titulo: string;
  categoria: string;
  imagem: string | null;
  link: string;
  preco: number | string;
  preco_de: number | string | null;
  frete: number | string | null;
  vendedor_oficial: boolean;
  disponivel: boolean;
  ultima_conferencia: string;
  selo: OfertaSalva["selo"]["selo"];
  desconto_real: number | string | null;
  preco_tipico: number | string | null;
  motivo?: MotivoMaquiado | null;
  historico_precos?: LinhaHistorico[];
};
type LinhaOferta = LinhaPublica & { id_na_loja: string };

const SELECT = "*, historico_precos(preco, em)";
const num = (v: number | string): number => Number(v);
const numOuNulo = (v: number | string | null): number | null => (v === null ? null : Number(v));

function dePublica(l: LinhaPublica): OfertaPublicada {
  const historico: PontoPreco[] = (l.historico_precos ?? [])
    .map((h) => ({ em: new Date(h.em), preco: num(h.preco) }))
    .sort((a, b) => a.em.getTime() - b.em.getTime());
  return {
    id: l.id,
    slug: l.slug,
    loja: l.loja,
    titulo: l.titulo,
    categoria: l.categoria,
    imagem: l.imagem,
    link: l.link,
    preco: num(l.preco),
    precoDe: numOuNulo(l.preco_de),
    frete: numOuNulo(l.frete),
    vendedorOficial: l.vendedor_oficial,
    disponivel: l.disponivel,
    ultimaConferencia: new Date(l.ultima_conferencia),
    selo: {
      selo: l.selo,
      descontoReal: numOuNulo(l.desconto_real),
      precoTipico: numOuNulo(l.preco_tipico),
      ...(l.selo === "maquiado" && l.motivo ? { motivo: l.motivo } : {}),
    },
    historico,
  };
}

const deLinha = (l: LinhaOferta): OfertaSalva => ({ ...dePublica(l), idNaLoja: l.id_na_loja });

// O chamador reutiliza o id existente de (loja, id_na_loja); trocar a PK quebraria historico_precos.
function paraLinha(o: OfertaSalva) {
  return {
    id: o.id,
    slug: o.slug,
    loja: o.loja,
    id_na_loja: o.idNaLoja,
    titulo: o.titulo,
    categoria: o.categoria,
    imagem: o.imagem,
    link: o.link,
    preco: o.preco,
    preco_de: o.precoDe,
    frete: o.frete,
    vendedor_oficial: o.vendedorOficial,
    disponivel: o.disponivel,
    ultima_conferencia: o.ultimaConferencia.toISOString(),
    selo: o.selo.selo,
    desconto_real: o.selo.descontoReal,
    preco_tipico: o.selo.precoTipico,
    motivo: o.selo.selo === "maquiado" ? (o.selo.motivo ?? null) : null,
  };
}

function ok<T>(r: { data: T | null; error: { message: string } | null }, ctx: string): T {
  if (r.error) throw new Error(`${ctx}: ${r.error.message}`);
  return r.data as T;
}

/**
 * Fino mapeador sobre o Supabase. A chave vem só do construtor: a de serviço (service_role) na coleta,
 * que grava; a anon no snapshot, que só lê a visão pública (listarPublicas).
 */
export class RepositorioSupabase implements RepositorioOfertas {
  private db: SupabaseClient;

  /** Recebe URL e chave; ou um cliente pronto (usado nos testes com um dublê). */
  constructor(url: string, chave: string);
  constructor(cliente: SupabaseClient);
  constructor(urlOuCliente: string | SupabaseClient, chave?: string) {
    this.db =
      typeof urlOuCliente === "string"
        ? createClient(urlOuCliente, chave ?? "", { auth: { persistSession: false } })
        : urlOuCliente;
  }

  async listarPorLoja(loja: Loja): Promise<OfertaSalva[]> {
    const r = await this.db.from("ofertas").select(SELECT).eq("loja", loja);
    return ok(r, "listarPorLoja").map((l) => deLinha(l as LinhaOferta));
  }

  async listarPublicas(): Promise<OfertaPublicada[]> {
    const r = await this.db.from("ofertas_publicas").select(SELECT);
    return ok(r, "listarPublicas").map((l) => dePublica(l as LinhaPublica));
  }

  async salvar(o: OfertaSalva): Promise<void> {
    const up = await this.db
      .from("ofertas")
      .upsert(paraLinha(o), { onConflict: "loja,id_na_loja" })
      .select("id")
      .single();
    const id = ok(up, "salvar/oferta").id as string;

    // O histórico recebido já é o completo e compactado: substitui o guardado (apaga e insere, nesta ordem).
    ok(await this.db.from("historico_precos").delete().eq("oferta_id", id), "salvar/apagar-historico");
    const linhas = o.historico.map((p) => ({ oferta_id: id, preco: p.preco, em: p.em.toISOString() }));
    if (linhas.length > 0) ok(await this.db.from("historico_precos").insert(linhas), "salvar/inserir-historico");
  }

  async marcarIndisponivel(ids: string[], em: Date): Promise<void> {
    if (ids.length === 0) return;
    ok(
      await this.db
        .from("ofertas")
        .update({ disponivel: false, ultima_conferencia: em.toISOString() })
        .in("id", ids),
      "marcarIndisponivel",
    );
  }
}
