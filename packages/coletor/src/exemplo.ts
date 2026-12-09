import type { OfertaColetada } from "@achadao/core";
import type { Coletor } from "./coletor";

const DUAS_HORAS_MS = 2 * 60 * 60 * 1000;

// 8 categorias x 5 produtos: [título, preço-base em reais]
const CATALOGO: Record<string, [string, number][]> = {
  Eletrônicos: [
    ["Smart TV 50 polegadas 4K UHD", 2299],
    ["Caixa de Som Bluetooth Portátil 20W", 189],
    ["Fone de Ouvido Bluetooth com Cancelamento de Ruído", 259],
    ["Soundbar 2.1 com Subwoofer", 749],
    ["Carregador Portátil Power Bank 10000mAh", 99],
  ],
  Games: [
    ["Controle sem Fio para Console", 349],
    ["Headset Gamer com Microfone", 199],
    ["Mouse Gamer RGB 7200 DPI", 89],
    ["Teclado Mecânico Gamer ABNT2", 229],
    ["Cadeira Gamer Reclinável", 899],
  ],
  Casa: [
    ["Air Fryer 4 Litros Digital", 349],
    ["Aspirador de Pó Robô Wi-Fi", 799],
    ["Jogo de Panelas Antiaderente 5 Peças", 159],
    ["Liquidificador 1200W 2 Litros", 129],
    ["Cafeteira Elétrica Programável", 169],
  ],
  Celular: [
    ["Smartphone 128GB Tela 6.5 polegadas", 1299],
    ["Capa Anti-Impacto para Smartphone", 39],
    ["Película de Vidro Temperado 3D", 25],
    ["Carregador Turbo USB-C 25W", 79],
    ["Smartwatch com Monitor Cardíaco", 249],
  ],
  Informática: [
    ["Notebook 15.6 polegadas 8GB 256GB SSD", 2799],
    ["SSD 480GB SATA 2.5 polegadas", 189],
    ["Monitor 24 polegadas Full HD 75Hz", 649],
    ["Webcam Full HD com Microfone", 139],
    ["Roteador Wi-Fi 6 Dual Band", 289],
  ],
  Moda: [
    ["Tênis Esportivo Masculino Running", 199],
    ["Camiseta Algodão Básica Unissex", 39],
    ["Jaqueta Corta-Vento Impermeável", 179],
    ["Mochila Notebook Resistente à Água", 119],
    ["Relógio Analógico Masculino Aço Inox", 249],
  ],
  Esporte: [
    ["Bicicleta Aro 29 21 Marchas", 1199],
    ["Kit Halteres Ajustáveis 20kg", 259],
    ["Tapete de Yoga Antiderrapante", 59],
    ["Bola de Futebol de Campo Oficial", 109],
    ["Garrafa Térmica Esportiva 1 Litro", 69],
  ],
  Beleza: [
    ["Secador de Cabelo Profissional 2000W", 159],
    ["Kit Skincare Hidratante Facial", 89],
    ["Perfume Masculino 100ml", 219],
    ["Barbeador Elétrico Recarregável", 129],
    ["Chapinha de Cabelo Bivolt Cerâmica", 99],
  ],
};

// hash determinístico de string -> [0, 1)
function aleatorio(chave: string): number {
  let h = 2166136261;
  for (const c of chave) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 2 ** 32;
}

const DIA_MS = 24 * 60 * 60 * 1000;
const CICLO_MS = 60 * DIA_MS;

/**
 * Cenários de preço, pelo índice do produto no catálogo. Os demais ficam estáveis com ruído de ±3%.
 * - queda: queda de verdade e mantida, começou `dias` antes do fim, preço fixo `fator` do base.
 * - alta e queda: sobe 35% nos 12 dias antes do fim e "cai" para +20% nos 2 últimos (metade do dobro).
 * - de inflado: preço estável, mas "de" de 1,8x o base.
 * - novo: só aparece nos últimos 10 dias (histórico em formação).
 */
const QUEDAS: Record<number, { dias: number; fator: number }> = {
  1: { dias: 3, fator: 0.78 },
  7: { dias: 5, fator: 0.7 },
  10: { dias: 2, fator: 0.85 },
  21: { dias: 4, fator: 0.82 },
  30: { dias: 6, fator: 0.88 },
};
const ALTA_E_QUEDA = new Set([11]);
const DE_INFLADO = new Set([4, 24]);
const NOVO = 38;
const SOME_NOS_SLOTS_IMPARES = 39;

function fatorDoPreco(i: number, diasAteFim: number, ruido: number): number {
  const queda = QUEDAS[i];
  if (queda && diasAteFim < queda.dias) return queda.fator; // preço de promoção fixo
  if (ALTA_E_QUEDA.has(i)) {
    if (diasAteFim < 2) return 1.2;
    if (diasAteFim < 12) return 1.35;
  }
  return 1 + 0.06 * (ruido - 0.5); // ±3%
}

export class ColetorExemplo implements Coletor {
  readonly loja = "exemplo" as const;
  readonly ausenciaEsgota = true; // catálogo fixo e completo a cada coleta
  private readonly agora: () => Date;
  private readonly fim: Date | undefined;

  /**
   * `fim`: instante em que termina a simulação (o snapshot de exemplo passa o "agora" final), para os
   * cenários acontecerem no fim da janela. Sem ele (coleta contínua), os cenários se repetem a cada 60 dias.
   */
  constructor(
    private readonly semente: number,
    opcoes: { agora?: () => Date; fim?: Date } = {},
  ) {
    this.agora = opcoes.agora ?? (() => new Date());
    this.fim = opcoes.fim;
  }

  async coletar(): Promise<OfertaColetada[]> {
    const agora = this.agora().getTime();
    const slot = Math.floor(agora / DUAS_HORAS_MS);
    const fim = this.fim?.getTime() ?? Math.ceil((agora + 1) / CICLO_MS) * CICLO_MS;
    const diasAteFim = (fim - agora) / DIA_MS;
    const ofertas: OfertaColetada[] = [];
    let i = 0;
    for (const [categoria, produtos] of Object.entries(CATALOGO)) {
      for (const [titulo, base] of produtos) {
        const idNaLoja = `ex-${String(i + 1).padStart(3, "0")}`;
        const indice = i++;
        if (indice === NOVO && diasAteFim >= 10) continue;
        const fator = fatorDoPreco(indice, diasAteFim, aleatorio(`${this.semente}:${idNaLoja}:${slot}`));
        const preco = Math.round(base * fator * 100) / 100;
        const precoDe = DE_INFLADO.has(indice)
          ? Math.round(base * 1.8 * 100) / 100
          : ALTA_E_QUEDA.has(indice)
            ? Math.round(base * 1.4 * 100) / 100
            : indice % 3 === 0
              ? Math.round(base * 1.1 * 100) / 100
              : null;
        ofertas.push({
          loja: this.loja,
          idNaLoja,
          titulo,
          categoria,
          preco,
          precoDe,
          frete: indice % 7 === 3 ? 19.9 : 0,
          imagem: null,
          link: `https://example.com/p/${idNaLoja}`,
          disponivel: !(indice === SOME_NOS_SLOTS_IMPARES && slot % 2 === 1),
          vendedorOficial: indice % 6 !== 5,
        });
      }
    }
    return ofertas;
  }
}
