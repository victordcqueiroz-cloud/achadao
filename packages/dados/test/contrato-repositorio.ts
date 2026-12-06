import { randomUUID } from "node:crypto";
import { compactarHistorico, type PontoPreco } from "@achadao/core";
import { describe, expect, it } from "vitest";
import type { OfertaSalva, RepositorioOfertas } from "../src/index";

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

function oferta(p: Partial<OfertaSalva> = {}): OfertaSalva {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "fone-1",
    loja: "exemplo",
    idNaLoja: "A1",
    titulo: "Fone",
    categoria: "Áudio",
    preco: 100,
    precoDe: null,
    frete: 0,
    imagem: null,
    link: "https://example.com/a1",
    disponivel: true,
    vendedorOficial: false,
    selo: { selo: "formacao", descontoReal: null, precoTipico: null },
    ultimaConferencia: new Date("2026-12-01T12:00:00Z"),
    historico: [],
    ...p,
  };
}

/** Cada teste usa ids novos: o contrato também roda num banco de teste que não é zerado entre testes. */
function nova(): (p?: Partial<OfertaSalva>) => OfertaSalva {
  const id = randomUUID();
  return (p = {}) => oferta({ id, idNaLoja: `contrato-${id}`, slug: `contrato-${id}`, ...p });
}

async function buscar(repo: RepositorioOfertas, o: OfertaSalva): Promise<OfertaSalva> {
  const achada = (await repo.listarPorLoja(o.loja)).find((x) => x.idNaLoja === o.idNaLoja);
  if (!achada) throw new Error(`oferta ${o.idNaLoja} não encontrada`);
  return achada;
}

const ordenar = (h: PontoPreco[]) =>
  [...h].sort((a, b) => a.em.getTime() - b.em.getTime()).map((p) => ({ em: p.em.toISOString(), preco: p.preco }));

/**
 * Contrato que toda implementação de RepositorioOfertas cumpre. Usa só a interface pública,
 * então roda igual contra a memória e contra um Supabase de verdade (banco de teste vazio).
 */
export function contratoRepositorio(nome: string, criar: () => Promise<RepositorioOfertas>): void {
  describe(`contrato do repositório: ${nome}`, () => {
    it("duas coletas com mais de 7 dias entre elas: o histórico salvo é exatamente o compactado", async () => {
      const repo = await criar();
      const mk = nova();
      const t1 = new Date("2026-11-20T12:00:00Z");
      // primeira coleta: leituras de 2 em 2 horas nos últimos 3 dias, preços diferentes ao longo do dia
      const leituras: PontoPreco[] = [];
      for (let t = t1.getTime() - 3 * DIA; t <= t1.getTime(); t += 2 * HORA) leituras.push({ em: new Date(t), preco: 100 + ((t / HORA) % 5) });
      const h1 = compactarHistorico(leituras, t1);
      await repo.salvar(mk({ ultimaConferencia: t1, historico: h1 }));
      expect(ordenar((await buscar(repo, mk())).historico)).toEqual(ordenar(h1));

      // segunda coleta 10 dias depois: os dias antigos ficam só com o menor preço do dia
      const t2 = new Date(t1.getTime() + 10 * DIA);
      const salva = await buscar(repo, mk());
      const h2 = compactarHistorico([...salva.historico, { em: t2, preco: 90 }], t2);
      expect(h2.length).toBeLessThan(h1.length);
      await repo.salvar(mk({ id: salva.id, preco: 90, ultimaConferencia: t2, historico: h2 }));

      const depois = await buscar(repo, mk());
      expect(ordenar(depois.historico)).toEqual(ordenar(h2));
      expect(depois.preco).toBe(90);
    });

    it("salvar com histórico menor remove os pontos que saíram", async () => {
      const repo = await criar();
      const mk = nova();
      const em = (d: number) => new Date(Date.UTC(2026, 10, d, 12));
      await repo.salvar(mk({ historico: [{ em: em(1), preco: 10 }, { em: em(2), preco: 11 }, { em: em(3), preco: 12 }] }));
      await repo.salvar(mk({ historico: [{ em: em(1), preco: 10 }, { em: em(3), preco: 12 }] }));
      expect(ordenar((await buscar(repo, mk())).historico)).toEqual(ordenar([{ em: em(1), preco: 10 }, { em: em(3), preco: 12 }]));
    });

    it("guarda o selo com o motivo do maquiado", async () => {
      const repo = await criar();
      const mk = nova();
      await repo.salvar(mk({ selo: { selo: "maquiado", descontoReal: 5, precoTipico: 105, motivo: "de_inflado" } }));
      expect((await buscar(repo, mk())).selo).toEqual({ selo: "maquiado", descontoReal: 5, precoTipico: 105, motivo: "de_inflado" });
      await repo.salvar(mk({ selo: { selo: "normal", descontoReal: 0, precoTipico: 100 } }));
      expect((await buscar(repo, mk())).selo).toEqual({ selo: "normal", descontoReal: 0, precoTipico: 100 });
    });
  });
}
