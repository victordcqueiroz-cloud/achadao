const NBSP = " ";
const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const OFFSET_MANAUS_MS = -4 * 60 * 60 * 1000;

export function formatarPreco(valor: number): string {
  const [inteiro = "0", centavos = "00"] = Math.abs(valor).toFixed(2).split(".");
  const milhar = inteiro.replace(/\B(?=(\d{3})+$)/g, ".");
  return `${valor < 0 ? "-" : ""}R$${NBSP}${milhar},${centavos}`;
}

export function descreverHistorico(h: { em: string; preco: number }[]): string {
  const primeiro = h[0];
  const ultimo = h.at(-1);
  if (!primeiro || !ultimo) return "Ainda sem histórico de preços";
  if (h.length < 2) return `Preço registrado: ${formatarPreco(ultimo.preco)}, histórico em formação`;
  const de = formatarPreco(primeiro.preco);
  const para = formatarPreco(ultimo.preco);
  if (ultimo.preco < primeiro.preco) return `Caiu de ${de} para ${para} nos últimos 60 dias`;
  if (ultimo.preco > primeiro.preco) return `Subiu de ${de} para ${para} nos últimos 60 dias`;
  return `Estável em ${para} nos últimos 60 dias`;
}

/** "5 de dez., 14:00" no fuso America/Manaus (UTC-4, sem horário de verão). */
export function formatarConferencia(iso: string): string {
  const d = new Date(new Date(iso).getTime() + OFFSET_MANAUS_MS);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}, ${hh}:${mm}`;
}

export function descreverFrete(frete: number | null): string {
  if (frete === null) return "Frete: consulte na loja"; // a loja não informa: nunca dizer "grátis"
  return frete === 0 ? "Frete grátis" : `Frete ${formatarPreco(frete)}`;
}

const HORA_SP = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "HH:MM" no fuso America/Sao_Paulo, ou null se o instante não for uma data válida (nunca inventa hora). */
export function formatarHoraSaoPaulo(iso: string): string | null {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : HORA_SP.format(d);
}
