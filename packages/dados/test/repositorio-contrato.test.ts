import type { SupabaseClient } from "@supabase/supabase-js";
import { RepositorioMemoria, RepositorioSupabase } from "../src/index";
import { contratoRepositorio } from "./contrato-repositorio";
import { BancoFalso } from "./supabase-falso";

contratoRepositorio("memória", async () => new RepositorioMemoria());
contratoRepositorio("Supabase (dublê do PostgREST)", async () => new RepositorioSupabase(new BancoFalso() as unknown as SupabaseClient));

// Contra um banco Supabase de teste de verdade (vazio, com as migrações aplicadas). Nunca use o de produção.
const url = process.env["SUPABASE_TESTE_URL"];
const chave = process.env["SUPABASE_TESTE_SERVICE_ROLE_KEY"];
if (url && chave) contratoRepositorio("Supabase (banco de teste)", async () => new RepositorioSupabase(url, chave));
