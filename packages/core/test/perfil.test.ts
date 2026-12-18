import { describe, expect, it } from "vitest";
import { foraDoPerfil } from "../src/perfil";

describe("foraDoPerfil", () => {
  it.each([
    "2 Botões Liga Desliga Inox Airfryer Mondial Afn-50-bi Afn-40 Reposição",
    "Botão Air Fryer Mondial Afn-40 Afn-50 Afn-51 Aff-01 Afps-01",
    "Botão Do Liquidificador Mondial L-1200 Preto",
    "Acoplamento Com Anel Liquidificador Personal Blender Mondial",
    "Alça Cabo Puxador Fritadeira Airfryer Mondial Af-33 / Af-34",
    "Cabo De Força Panela De Arroz Elétrica Fio de Energia Tomada Bilvolt Diversas Marcas",
    "Câmara de ar aro 29 kenda 29x1.9–2.30 schrader 48MM mtb",
    "30 Adesivos de Mini Tubete 8cm Personalizado Peppa Pig",
    "Adesivos Tereré Para Garrafa Térmica 30 Unid 6cm",
    "Apostila Pc-rj Necropsia - Técnico Policial De Necropsia",
    "APOSTILA A4 com 39 Atividades",
  ])("tira %s", (titulo) => {
    expect(foraDoPerfil(titulo)).toBe(true);
  });

  it.each([
    "Cabo de Vídeo Ugreen Hdmi 2.1 Macho/Macho 8k60Hz 1M Preto",
    "Controle Sem Fio com Botões Traseiros",
    "Airfryer De Luxo 110v Ou 220v Gourmet Forma De Vidro Creme",
    "Bicicleta MTB Aro 29 com Suspensão Dianteira para Maior Conforto",
    "Liquidificador Mondial Turbo Power L99 1200W",
    "Garrafa Térmica 1L Inox",
    "A Cabana – William P. Young | Romance e Ficção",
  ])("mantém %s", (titulo) => {
    expect(foraDoPerfil(titulo)).toBe(false);
  });
});
