import { describe, expect, it } from "vitest";
import { ColetorExemplo } from "../../src/exemplo";
import { ColetorShopee } from "../../src/shopee/coletor-shopee";
import { escolherColetores } from "../../src/selecao";
import { APP_ID, SEGREDO } from "./fixtures";

const BUSCAS = [{ categoria: "Games", palavra: "headset", limite: 5 }];
const escolher = (env: Record<string, string | undefined>) => {
  const log: string[] = [];
  const coletores = escolherColetores(env, { registrar: (m) => log.push(m), carregarBuscas: () => BUSCAS });
  return { coletores, log };
};

describe("escolherColetores", () => {
  it("sem as variáveis: só o exemplo, com uma linha de log", () => {
    const { coletores, log } = escolher({});
    expect(coletores).toHaveLength(1);
    expect(coletores[0]).toBeInstanceOf(ColetorExemplo);
    expect(log).toHaveLength(1);
    expect(log[0]).toContain("SHOPEE_APP_ID");
  });

  it.each([
    ["só o app id", { SHOPEE_APP_ID: APP_ID }],
    ["só o segredo", { SHOPEE_SECRET: SEGREDO }],
    ["vazias (secret não criado no GitHub)", { SHOPEE_APP_ID: "", SHOPEE_SECRET: "" }],
    ["só espaços", { SHOPEE_APP_ID: "  ", SHOPEE_SECRET: SEGREDO }],
  ])("configuração incompleta (%s): mantém o exemplo, sem vazar o segredo", (_n, env) => {
    const { coletores, log } = escolher(env);
    expect(coletores.map((c) => c.loja)).toEqual(["exemplo"]);
    expect(log).toHaveLength(1);
    expect(log.join("\n")).not.toContain(SEGREDO);
  });

  it("com as duas variáveis: só a Shopee, nunca o exemplo junto", () => {
    const { coletores, log } = escolher({ SHOPEE_APP_ID: APP_ID, SHOPEE_SECRET: SEGREDO });
    expect(coletores).toHaveLength(1);
    expect(coletores[0]).toBeInstanceOf(ColetorShopee);
    expect(coletores.some((c) => c instanceof ColetorExemplo)).toBe(false);
    expect(log.join("\n")).not.toContain(SEGREDO);
  });
});
