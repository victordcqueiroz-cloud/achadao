import { RepositorioSupabase } from "./supabase";
import { exportarSnapshot } from "./snapshot";
import { gravarSnapshot } from "./snapshot-arquivo";

function exigir(nome: string): string {
  const v = process.env[nome];
  if (!v) {
    console.error(`Variável de ambiente ${nome} não definida. Defina-a antes de gerar o snapshot.`);
    process.exit(1);
  }
  return v;
}

const repo = new RepositorioSupabase(exigir("SUPABASE_URL"), exigir("SUPABASE_SERVICE_ROLE_KEY"));
const snapshot = await exportarSnapshot(repo, new Date());
const caminho = gravarSnapshot(snapshot);
console.log(`Snapshot gravado em ${caminho}: ${snapshot.ofertas.length} ofertas, ${snapshot.categorias.length} categorias.`);
