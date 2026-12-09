import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { RepositorioSupabase, type OfertaSalva } from "../src/index";
import { BancoFalso } from "./supabase-falso";

const oferta: OfertaSalva = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "fone-1",
  loja: "exemplo",
  idNaLoja: "id-interno-da-loja",
  titulo: "Fone",
  categoria: "Áudio",
  preco: 100,
  precoDe: null,
  frete: 0,
  imagem: null,
  link: "https://example.com/a1",
  disponivel: true,
  vendedorOficial: false,
  selo: { selo: "formacao", descontoReal: null, precoTipico: null },
  ultimaConferencia: new Date("2026-12-01T12:00:00Z"),
  historico: [{ em: new Date("2026-12-01T12:00:00Z"), preco: 100 }],
};

describe("RepositorioSupabase.listarPublicas (B1)", () => {
  it("lê só a visão pública ofertas_publicas (a chave anon não lê a tabela ofertas inteira)", async () => {
    const banco = new BancoFalso();
    const repo = new RepositorioSupabase(banco as unknown as SupabaseClient);
    await repo.salvar(oferta);
    banco.consultadas.length = 0;
    const [lida] = await repo.listarPublicas();
    expect(banco.consultadas).toEqual(["ofertas_publicas"]);
    expect(lida).not.toHaveProperty("idNaLoja");
    expect(lida!.titulo).toBe("Fone");
    expect(lida!.historico).toEqual(oferta.historico);
  });
});

describe("frete nulo (desconhecido)", () => {
  it("grava e lê null sem virar 0", async () => {
    const banco = new BancoFalso();
    const repo = new RepositorioSupabase(banco as unknown as SupabaseClient);
    await repo.salvar({ ...oferta, frete: null });
    const [lida] = await repo.listarPublicas();
    expect(lida!.frete).toBeNull();
  });
});

// Contra um banco Supabase de teste de verdade (com as migrações aplicadas). Nunca use o de produção.
const url = process.env["SUPABASE_TESTE_URL"];
const anon = process.env["SUPABASE_TESTE_ANON_KEY"];
describe.runIf(Boolean(url && anon))("chave anon no banco de teste (B1)", () => {
  const cliente = async () => (await import("@supabase/supabase-js")).createClient(url!, anon!, { auth: { persistSession: false } });

  it("lê a visão pública", async () => {
    await expect(new RepositorioSupabase(url!, anon!).listarPublicas()).resolves.toBeInstanceOf(Array);
  });
  it("não lê id_na_loja nem as tabelas internas", async () => {
    const db = await cliente();
    expect((await db.from("ofertas").select("id_na_loja").limit(1)).error).not.toBeNull();
    for (const t of ["lojas", "votos", "alertas", "posts_telegram"]) expect((await db.from(t).select("*").limit(1)).error).not.toBeNull();
  });
  it("não grava", async () => {
    const db = await cliente();
    expect((await db.from("cupons").insert({ loja: "exemplo", codigo: "x", descricao: "x" })).error).not.toBeNull();
  });
});
