import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const raiz = resolve(import.meta.dirname, "..");
type Passo = { name?: string; uses?: string; run?: string; with?: Record<string, unknown>; env?: Record<string, string> };
type Job = { needs?: string | string[]; environment?: string; permissions?: Record<string, string>; steps: Passo[] };
type Workflow = { permissions?: Record<string, string>; jobs: Record<string, Job> };
const ler = (nome: string) => parse(readFileSync(join(raiz, ".github/workflows", nome), "utf8")) as Workflow;

const segredos = (job: Job) =>
  [...new Set(job.steps.flatMap((p) => Object.values(p.env ?? {}).flatMap((v) => [...String(v).matchAll(/secrets\.(\w+)/g)].map((m) => m[1]!))))].sort();
const variaveis = (job: Job) =>
  [...new Set(job.steps.flatMap((p) => Object.values(p.env ?? {}).flatMap((v) => [...String(v).matchAll(/vars\.(\w+)/g)].map((m) => m[1]!))))].sort();

describe.each(["ci.yml", "coletar-e-publicar.yml"])("%s", (arquivo) => {
  const wf = ler(arquivo);
  it("permissões só de leitura", () => {
    expect(wf.permissions).toEqual({ contents: "read" });
    for (const job of Object.values(wf.jobs)) if (job.permissions) expect(job.permissions).toEqual({ contents: "read" });
  });
  it("toda ação fixada por hash de commit completo", () => {
    for (const job of Object.values(wf.jobs))
      for (const p of job.steps) if (p.uses) expect(p.uses).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40}$/);
  });
  it("nenhum ${{ }} dentro de run (valores passam por env)", () => {
    for (const job of Object.values(wf.jobs)) for (const p of job.steps) if (p.run) expect(p.run).not.toContain("${{");
  });
  it("checkout sem guardar credenciais", () => {
    for (const job of Object.values(wf.jobs))
      for (const p of job.steps) if (p.uses?.startsWith("actions/checkout@")) expect(p.with?.["persist-credentials"]).toBe(false);
  });
});

describe("ci.yml", () => {
  it("nunca recebe segredos", () => {
    for (const job of Object.values(ler("ci.yml").jobs)) expect(segredos(job)).toEqual([]);
  });
});

describe("coletar-e-publicar.yml (M4: um job por segredo)", () => {
  const { jobs } = ler("coletar-e-publicar.yml");

  it("três jobs em sequência: coletar → construir → publicar", () => {
    expect(Object.keys(jobs)).toEqual(["coletar", "construir", "publicar"]);
    expect(jobs["coletar"]!.needs).toBeUndefined();
    expect(jobs["construir"]!.needs).toBe("coletar");
    expect(jobs["publicar"]!.needs).toBe("construir");
  });

  it.each(["coletar", "construir", "publicar"])("%s usa o environment producao e só lê o repositório", (nome) => {
    expect(jobs[nome]!.environment).toBe("producao");
    expect(jobs[nome]!.permissions).toEqual({ contents: "read" });
  });

  it("cada job recebe só os seus segredos e variáveis", () => {
    expect(segredos(jobs["coletar"]!)).toEqual(["SHOPEE_APP_ID", "SHOPEE_SECRET", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL"]);
    expect(variaveis(jobs["coletar"]!)).toEqual([]);
    expect(segredos(jobs["construir"]!)).toEqual(["SUPABASE_ANON_KEY", "SUPABASE_URL"]);
    expect(variaveis(jobs["construir"]!)).toEqual(["SITE_URL"]);
    expect(segredos(jobs["publicar"]!)).toEqual(["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN"]);
    expect(variaveis(jobs["publicar"]!)).toEqual(["CLOUDFLARE_PAGES_PROJECT"]);
  });

  const passo = (job: string, texto: string) => jobs[job]!.steps.find((p) => p.run?.includes(texto));

  it("o snapshot usa a chave anon; build e verificação não recebem segredos", () => {
    expect(Object.keys(passo("construir", "snapshot")!.env!).sort()).toEqual(["SUPABASE_ANON_KEY", "SUPABASE_URL"]);
    expect(Object.keys(passo("construir", "npm run build")!.env!)).toEqual(["SITE_URL"]);
    expect(passo("construir", "npm run verificar")!.env).toBeUndefined();
  });

  it("os segredos da Shopee só aparecem no passo que roda a coleta", () => {
    const comShopee = Object.entries(jobs).flatMap(([nome, job]) =>
      job.steps.filter((p) => JSON.stringify(p.env ?? {}).includes("SHOPEE")).map((p) => `${nome}:${p.run}`),
    );
    expect(comShopee).toEqual(["coletar:npm run coletar"]);
  });

  it("construir verifica antes de enviar o dist como artifact", () => {
    const passos = jobs["construir"]!.steps;
    const verificar = passos.findIndex((p) => p.run?.includes("npm run verificar"));
    const envio = passos.findIndex((p) => p.uses?.startsWith("actions/upload-artifact@"));
    expect(verificar).toBeGreaterThan(-1);
    expect(envio).toBeGreaterThan(verificar);
    expect(passos[envio]!.with?.["path"]).toBe("apps/web/dist");
  });

  it("publicar baixa o artifact, instala sem scripts e só o wrangler recebe o token", () => {
    const passos = jobs["publicar"]!.steps;
    const download = passos.find((p) => p.uses?.startsWith("actions/download-artifact@"));
    expect(download).toBeDefined();
    const instalar = passos.filter((p) => p.run?.includes("npm ci"));
    expect(instalar.map((p) => p.run!.trim())).toEqual(["npm ci --ignore-scripts"]);
    const comSegredo = passos.filter((p) => segredos({ steps: [p] }).length > 0);
    expect(comSegredo).toHaveLength(1);
    expect(comSegredo[0]!.run).toMatch(/^npx --no-install wrangler pages deploy /);
    expect(comSegredo[0]!.run).toContain(String(download!.with?.["path"]));
    expect(passos.some((p) => p.run?.includes("npm run"))).toBe(false); // nada de build aqui
  });
});

describe("dependabot.yml (M5)", () => {
  const config = parse(readFileSync(join(raiz, ".github/dependabot.yml"), "utf8")) as { updates: { "package-ecosystem": string; cooldown?: { "default-days"?: number } }[] };
  it("todo bloco espera 7 dias antes de propor uma versão nova", () => {
    expect(config.updates.map((u) => u["package-ecosystem"]).sort()).toEqual(["github-actions", "npm"]);
    for (const u of config.updates) expect(u.cooldown?.["default-days"]).toBe(7);
  });
});
