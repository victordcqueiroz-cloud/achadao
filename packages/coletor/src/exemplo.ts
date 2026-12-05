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

export class ColetorExemplo implements Coletor {
  readonly loja = "exemplo" as const;
  private readonly agora: () => Date;

  constructor(
    private readonly semente: number,
    opcoes: { agora?: () => Date } = {},
  ) {
    this.agora = opcoes.agora ?? (() => new Date());
  }

  async coletar(): Promise<OfertaColetada[]> {
    const slot = Math.floor(this.agora().getTime() / DUAS_HORAS_MS);
    const ofertas: OfertaColetada[] = [];
    let i = 0;
    for (const [categoria, produtos] of Object.entries(CATALOGO)) {
      for (const [titulo, base] of produtos) {
        const idNaLoja = `ex-${String(i + 1).padStart(3, "0")}`;
        // preço varia de 85% a 115% do base a cada slot de 2 horas
        const fator = 0.85 + 0.3 * aleatorio(`${this.semente}:${idNaLoja}:${slot}`);
        const preco = Math.round(base * fator * 100) / 100;
        const inflado = i % 10 === 4; // "de" muito acima do normal (> 1.5x)
        ofertas.push({
          loja: this.loja,
          idNaLoja,
          titulo,
          categoria,
          preco,
          precoDe: inflado ? Math.round(base * 1.8 * 100) / 100 : i % 3 === 0 ? Math.round(base * 1.1 * 100) / 100 : null,
          frete: i % 7 === 3 ? 19.9 : 0,
          imagem: null,
          link: `https://example.com/p/${idNaLoja}`,
          disponivel: !(i === 39 && slot % 2 === 1), // some nos slots ímpares
          vendedorOficial: i % 6 !== 5,
        });
        i++;
      }
    }
    return ofertas;
  }
}
