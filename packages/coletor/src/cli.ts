import { RepositorioSupabase } from "@achadao/dados";
import { executarColeta } from "./executar";
import { avaliarSaida } from "./saida";
import { escolherColetores } from "./selecao";

function exigir(nome: string): string {
  const v = process.env[nome];
  if (!v) {
    console.error(`Variável de ambiente ${nome} não definida. Defina-a antes de rodar a coleta.`);
    process.exit(1);
  }
  return v;
}

const repo = new RepositorioSupabase(exigir("SUPABASE_URL"), exigir("SUPABASE_SERVICE_ROLE_KEY"));
const relatorios = await executarColeta(escolherColetores(process.env), repo, new Date());

for (const r of relatorios) {
  console.log(
    `${r.loja}: salvas=${r.salvas} rejeitadas=${r.rejeitadas.length} indisponiveis=${r.indisponiveis} erro=${r.erro ?? "nenhum"}`,
  );
}
const saida = avaliarSaida(relatorios);
for (const linha of saida.linhas) console.error(linha);
if (saida.codigo !== 0) process.exit(saida.codigo);
