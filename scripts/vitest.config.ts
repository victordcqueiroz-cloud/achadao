import { defineConfig } from "vitest/config";

// Testes dos scripts da raiz (verificar-build). O build real do Astro leva um tempo, daí o timeout maior.
export default defineConfig({ test: { include: ["**/*.test.ts"], testTimeout: 180_000, hookTimeout: 180_000 } });
