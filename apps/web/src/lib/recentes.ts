/** Põe `termo` no começo da lista de buscas recentes: sem espaços nas pontas, sem vazio e sem repetir (ignora maiúsculas). */
export function adicionarRecente(lista: readonly string[], termo: string, max = 5): string[] {
  const novo = termo.trim();
  if (novo === "") return [...lista];
  const chave = novo.toLowerCase();
  return [novo, ...lista.filter((t) => t.toLowerCase() !== chave)].slice(0, max);
}
