import { createHash } from "node:crypto";

/**
 * Assinatura da Open API de afiliados da Shopee:
 * SHA256(AppId + Timestamp + Payload + Secret), em hexadecimal minúsculo.
 * `corpo` é o JSON exatamente como será enviado (qualquer byte a mais ou a menos muda a assinatura).
 */
export function assinar(appId: string, timestamp: number, corpo: string, segredo: string): string {
  return createHash("sha256").update(`${appId}${timestamp}${corpo}${segredo}`).digest("hex");
}

/** Valor do header Authorization. Não contém o segredo, só a assinatura derivada dele. */
export function montarAutorizacao(appId: string, timestamp: number, corpo: string, segredo: string): string {
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${assinar(appId, timestamp, corpo, segredo)}`;
}
