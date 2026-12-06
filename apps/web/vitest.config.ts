import { getViteConfig } from "astro/config";

// astro e vitest trazem versões diferentes do vite; o tipo de `test` não casa, mas funciona em tempo de execução.
const config = { test: { include: ["test/**/*.test.ts"] } } as unknown as Parameters<typeof getViteConfig>[0];
export default getViteConfig(config);
