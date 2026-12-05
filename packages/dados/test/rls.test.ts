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
