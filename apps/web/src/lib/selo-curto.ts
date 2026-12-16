import type { OfertaPublica } from "@achadao/dados";

export type VarianteSelo = "bom" | "neutro" | "maquiado" | "formacao";

export type SeloDescrito = {
  /** Classe do selo (`selo-${variante}`): real, normal, maquiado ou histórico em formação. */
  variante: VarianteSelo;
  /** Frase completa, para leitor de tela e para o `title`. */
  texto: string;
  /** Linha visível curta: diz o mesmo que a frase completa, sem prometer mais do que ela. */
  curto: string;
  /** Só é verdade quando a loja inflou o preço "de" e ele existe: aí o "de" da loja aparece riscado. */
  deInflado: boolean;
};

/**
 * Único lugar que decide o texto do selo. Usado pelo Selo.astro e pelo /busca.json,
 * então o card montado no navegador diz exatamente o que o card do servidor diz.
 * O "−" é o sinal de menos (U+2212); o percentual só aparece quando o desconto real é maior que zero.
 */
export function seloCurto(resultado: OfertaPublica["selo"], precoDe: number | null = null): SeloDescrito {
  const { selo, descontoReal, motivo } = resultado;
  const pct = descontoReal ?? 0;
  const variante: VarianteSelo = selo === "maquiado" ? "maquiado" : selo === "formacao" ? "formacao" : selo === "menor_preco" || pct > 0 ? "bom" : "neutro";
  const real = pct > 0 ? `desconto real de ${pct}%` : "sem desconto real";
  const deInflado = selo === "maquiado" && motivo === "de_inflado" && precoDe !== null;

  let texto: string;
  if (selo === "formacao") texto = "Novo no Achadão: o histórico de preço ainda está em formação";
  else if (selo === "maquiado")
    texto = deInflado ? `Preço “de” inflado: ${real}` : motivo === "alta_previa" ? `Preço subiu antes da queda: ${real}` : `Desconto maquiado: ${real}`;
  else if (selo === "menor_preco") texto = pct > 0 ? `Menor preço em 60 dias, ${pct}% abaixo do típico` : "Menor preço em 60 dias";
  else texto = pct > 0 ? `${pct}% abaixo do preço típico` : "Preço normal, sem desconto real";

  let curto: string;
  if (selo === "formacao") curto = "Novo no Achadão";
  else if (selo === "maquiado") {
    const rotulo = motivo === "de_inflado" ? "“De” inflado" : motivo === "alta_previa" ? "Subiu antes da queda" : "Desconto maquiado";
    curto = pct > 0 ? `${rotulo} · real −${pct}%` : `${rotulo} · sem desconto real`;
  } else if (selo === "menor_preco") curto = pct > 0 ? `−${pct}% · menor em 60 dias` : "Menor em 60 dias";
  else curto = pct > 0 ? `−${pct}% abaixo do típico` : "Preço normal";

  return { variante, texto, curto, deInflado };
}
