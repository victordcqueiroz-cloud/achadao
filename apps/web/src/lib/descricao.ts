import { naLoja } from "@achadao/core";
import type { OfertaPublica } from "@achadao/dados";
import { formatarPreco } from "./formato";

type Descritivel = Pick<OfertaPublica, "preco" | "loja" | "disponivel" | "selo">;

/** O que o selo diz, numa frase curta (sem prometer desconto que não existe). */
export function resumirSelo(selo: OfertaPublica["selo"]): string {
  const pct = selo.descontoReal ?? 0;
  const real = pct > 0 ? `desconto real de ${pct}%` : "sem desconto real";
  switch (selo.selo) {
    case "formacao":
      return "Histórico em formação.";
    case "menor_preco":
      return pct > 0 ? `Menor preço em 60 dias, ${pct}% abaixo do típico.` : "Menor preço em 60 dias.";
    case "maquiado":
      return selo.motivo === "de_inflado"
        ? `Preço “de” inflado: ${real}.`
        : selo.motivo === "alta_previa"
          ? `Preço subiu antes da queda: ${real}.`
          : `Desconto maquiado: ${real}.`;
    case "normal":
      return pct > 0 ? `${pct}% abaixo do preço típico.` : "Preço normal, sem desconto real.";
  }
}

/** Meta description da página da oferta: descreve o selo de verdade. */
export function descreverOferta(o: Descritivel): string {
  if (!o.disponivel) return `Esgotado ${naLoja(o.loja)}. Último preço registrado ${formatarPreco(o.preco)}. Veja o histórico de 60 dias.`;
  return `Preço atual ${formatarPreco(o.preco)} ${naLoja(o.loja)}. ${resumirSelo(o.selo)} Veja o histórico de 60 dias.`;
}
