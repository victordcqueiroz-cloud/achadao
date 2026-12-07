import { expect, test } from "vitest";
import { diaCivilManaus } from "../src/index";

test("dia civil usa o fuso de Manaus (UTC-4)", () => {
  expect(diaCivilManaus(new Date("2026-12-05T02:00:00Z"))).toBe("2026-12-04");
  expect(diaCivilManaus(new Date("2026-12-05T04:00:00Z"))).toBe("2026-12-05");
});
