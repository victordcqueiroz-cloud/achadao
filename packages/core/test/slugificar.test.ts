import { describe, expect, it } from "vitest";
import { slugificar } from "../src/index";

describe("slugificar", () => {
  it("minúsculas, sem acentos, hífen único e sem hífens nas pontas", () => {
    expect(slugificar("Eletrônicos")).toBe("eletronicos");
    expect(slugificar("  Casa & Jardim!! ")).toBe("casa-jardim");
    expect(slugificar("Informática  /  Games")).toBe("informatica-games");
    expect(slugificar("---")).toBe("");
  });
});
