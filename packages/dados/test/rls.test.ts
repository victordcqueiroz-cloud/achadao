import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(__dirname, "../../../supabase/migrations");
const sql = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(DIR, f), "utf8"))
  .join("\n")
  .replace(/--[^\n]*/g, "");

const NOME = String.raw`(?:public\.)?"?(\w+)"?`;
const tabelas = [
  ...sql.matchAll(new RegExp(String.raw`create\s+table\s+(?:if\s+not\s+exists\s+)?${NOME}`, "gi")),
].map((m) => m[1]!.toLowerCase());
const comRls = new Set(
  [...sql.matchAll(new RegExp(String.raw`alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${NOME}\s+enable\s+row\s+level\s+security`, "gi"))].map(
    (m) => m[1]!.toLowerCase(),
  ),
);

describe("migrações: RLS", () => {
  it("encontra as 7 tabelas esperadas", () => {
    expect(tabelas.sort()).toEqual(
      ["alertas", "cupons", "historico_precos", "lojas", "ofertas", "posts_telegram", "votos"],
    );
  });

  it.each(tabelas)("tabela %s tem row level security habilitado", (t) => {
    expect(comRls.has(t)).toBe(true);
  });

  it("não concede insert/update/delete ao anon", () => {
    const grants = [...sql.matchAll(/grant\s+([^;]*?)\s+on\b[^;]*?\bto\s+[^;]*\banon\b/gi)];
    for (const g of grants) expect(g[1]).not.toMatch(/\b(insert|update|delete|all)\b/i);
  });

  it("políticas para anon são só de select e só nas tabelas públicas", () => {
    const pols = [...sql.matchAll(/create\s+policy\s+[^;]*;/gi)].map((m) => m[0]);
    const publicas: string[] = [];
    for (const p of pols) {
      expect(p).toMatch(/for\s+select/i);
      expect(p).toMatch(/to\s+anon/i);
      const t = p.match(/\bon\s+(?:public\.)?"?(\w+)"?/i)![1]!.toLowerCase();
      publicas.push(t);
    }
    expect(publicas.sort()).toEqual(["cupons", "historico_precos", "ofertas"]);
  });
});

const COLUNAS_PUBLICAS_OFERTAS = [
  "id", "slug", "loja", "titulo", "categoria", "imagem", "link", "preco", "preco_de", "frete",
  "vendedor_oficial", "disponivel", "ultima_conferencia", "selo", "desconto_real", "preco_tipico", "motivo",
];
const lista = (texto: string) => texto.split(",").map((c) => c.trim().replace(/"/g, "").toLowerCase()).filter(Boolean);
const grantsPara = (papel: string) =>
  [...sql.matchAll(new RegExp(String.raw`grant\s+([^;]*?)\s+on\s+(?:table\s+)?${NOME}\s+to\s+([^;]*);`, "gi"))]
    .filter((m) => lista(m[3]!).includes(papel))
    .map((m) => ({ privilegio: m[1]!.trim().toLowerCase(), objeto: m[2]!.toLowerCase() }));

describe("migrações: privilégios (defesa além do RLS)", () => {
  it.each(["tables", "sequences", "functions"])("revoga tudo de anon e authenticated em all %s do schema public", (tipo) => {
    expect(sql).toMatch(new RegExp(String.raw`revoke\s+all\s+on\s+all\s+${tipo}\s+in\s+schema\s+public\s+from\s+anon\s*,\s*authenticated\s*;`, "i"));
  });

  it.each(["tables", "sequences", "functions"])("objetos futuros (%s) nascem sem privilégios para anon e authenticated", (tipo) => {
    expect(sql).toMatch(
      new RegExp(String.raw`alter\s+default\s+privileges\s+for\s+role\s+postgres\s+in\s+schema\s+public\s+revoke\s+all\s+on\s+${tipo}\s+from\s+anon\s*,\s*authenticated\s*;`, "i"),
    );
  });

  it("os grants vêm depois do revoke (senão seriam desfeitos)", () => {
    const revoke = sql.search(/revoke\s+all\s+on\s+all\s+tables/i);
    const ultimoGrant = Math.max(...[...sql.matchAll(/\bgrant\s+select/gi)].map((m) => m.index!));
    expect(revoke).toBeGreaterThan(-1);
    expect(ultimoGrant).toBeGreaterThan(revoke);
  });

  it("authenticated não recebe nada (o site não tem contas)", () => {
    expect(grantsPara("authenticated")).toEqual([]);
  });

  it("anon só recebe select, e só no que o público precisa", () => {
    const grants = grantsPara("anon");
    for (const g of grants) expect(g.privilegio).toMatch(/^select\b/);
    expect([...new Set(grants.map((g) => g.objeto))].sort()).toEqual(["cupons", "historico_precos", "ofertas", "ofertas_publicas"]);
  });

  it("em ofertas, anon só lê colunas públicas (nunca id_na_loja)", () => {
    const deOfertas = grantsPara("anon").filter((g) => g.objeto === "ofertas");
    expect(deOfertas).toHaveLength(1);
    const colunas = /^select\s*\(([^)]*)\)$/.exec(deOfertas[0]!.privilegio);
    expect(colunas, "grant em ofertas precisa listar as colunas").not.toBeNull();
    expect(lista(colunas![1]!).sort()).toEqual([...COLUNAS_PUBLICAS_OFERTAS].sort());
  });

  it("visão ofertas_publicas: security_invoker (respeita RLS e grants de quem lê) e sem id_na_loja", () => {
    const visao = new RegExp(
      String.raw`create\s+(?:or\s+replace\s+)?view\s+${NOME}\s+with\s*\(\s*security_invoker\s*=\s*(?:true|on)\s*\)\s+as\s+select\s+([\s\S]*?)\s+from\s+(?:public\.)?ofertas\s*;`,
      "i",
    ).exec(sql);
    expect(visao, "visão ofertas_publicas não encontrada").not.toBeNull();
    expect(visao![1]!.toLowerCase()).toBe("ofertas_publicas");
    expect(lista(visao![2]!).sort()).toEqual([...COLUNAS_PUBLICAS_OFERTAS].sort());
  });
});

