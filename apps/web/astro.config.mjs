import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://achadao.pages.dev",
  output: "static",
  build: { inlineStylesheets: "never" },
  // Scripts pequenos seriam embutidos no HTML; a CSP (script-src 'self') só aceita arquivos externos.
  vite: { build: { assetsInlineLimit: 0 } },
});
