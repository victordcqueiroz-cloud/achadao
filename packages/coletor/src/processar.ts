import { randomUUID } from "node:crypto";
import {
  calcularSelo,
  compactarHistorico,
  validarOferta,
  type Loja,
  type Rejeicao,
} from "@achadao/core";
import type { OfertaSalva, RepositorioOfertas } from "@achadao/dados";
import type { Coletor } from "./coletor";
import { criarSlug } from "./slug";

export type RelatorioColeta = {
  loja: Loja;
  salvas: number;
  rejeitadas: Rejeicao[];
  indisponiveis: number;
  erro: string | null;
};

/** Uma coleta com mais ofertas que isso vem de um feed com defeito ou adulterado: o resto é rejeitado. */
export const LIMITE_OFERTAS_POR_COLETA = 2000;

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function processarColeta(
  coletor: Coletor,
  repo: RepositorioOfertas,
  agora: Date,
): Promise<RelatorioColeta> {
  const relatorio: RelatorioColeta = {
    loja: coletor.loja,
    salvas: 0,
    rejeitadas: [],
    indisponiveis: 0,
    erro: null,
  };
  try {
    const existentes = await repo.listarPorLoja(coletor.loja);
    const porIdNaLoja = new Map(existentes.map((o) => [o.idNaLoja, o]));
    const coletadas = await coletor.coletar();
    const vistos = new Set<string>();

    for (const [posicao, bruta] of coletadas.entries()) {
      let idNaLoja = "?";
      try {
        idNaLoja = bruta.idNaLoja;
        vistos.add(idNaLoja); // veio na coleta (mesmo rejeitada): não vira indisponível
        if (posicao >= LIMITE_OFERTAS_POR_COLETA) {
          relatorio.rejeitadas.push({
            idNaLoja,
            motivo: `acima do limite de ${LIMITE_OFERTAS_POR_COLETA} ofertas por coleta desta loja`,
          });
          continue;
        }
        const validacao = validarOferta(bruta);
        if (!validacao.ok) {
          relatorio.rejeitadas.push(validacao.rejeicao);
          continue;
        }
        const oferta = validacao.oferta;
        const anterior = porIdNaLoja.get(oferta.idNaLoja);
        const historicoAnterior = anterior?.historico ?? [];
        const salva: OfertaSalva = {
          ...oferta,
          id: anterior?.id ?? randomUUID(),
          slug: anterior?.slug ?? criarSlug(oferta.titulo, oferta.loja, oferta.idNaLoja),
          // histórico ANTES de acrescentar o ponto de hoje
          selo: calcularSelo(oferta.preco, oferta.precoDe, historicoAnterior, agora),
          historico: compactarHistorico([...historicoAnterior, { em: agora, preco: oferta.preco }], agora),
          ultimaConferencia: agora,
        };
        await repo.salvar(salva);
        relatorio.salvas++;
      } catch (e) {
        relatorio.rejeitadas.push({ idNaLoja, motivo: mensagem(e) });
      }
    }

    const sumidas = existentes.filter((o) => o.disponivel && !vistos.has(o.idNaLoja));
    if (sumidas.length > 0) {
      await repo.marcarIndisponivel(
        sumidas.map((o) => o.id),
        agora,
      );
      relatorio.indisponiveis = sumidas.length;
    }
  } catch (e) {
    relatorio.erro = mensagem(e);
  }
  return relatorio;
}
