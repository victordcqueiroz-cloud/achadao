import { describe, expect, it } from "vitest";
import { pareceGamer } from "../src/lib/gamer";

describe("pareceGamer", () => {
  it("aceita equipamento de jogo", () => {
    expect(pareceGamer("Cadeira Gamer Reclinável")).toBe(true);
    expect(pareceGamer("Headset 7.1 com microfone")).toBe(true);
    expect(pareceGamer("Controle sem fio para PS5")).toBe(true);
  });
  it("recusa o que veio por engano na busca", () => {
    expect(pareceGamer("Enfeite de Natal Grinch para árvore")).toBe(false);
    expect(pareceGamer("Calendário de mesa 2027")).toBe(false);
  });
});
