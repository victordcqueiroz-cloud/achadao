import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { SITE } from "@achadao/core";

export default defineConfig({
  site: SITE.url,
  output: "static",
  integrations: [sitemap({ filter: (pagina) => !pagina.endsWith("/404/") })],
  build: { inlineStylesheets: "never" },
  // Scripts pequenos seriam embutidos no HTML; a CSP (script-src 'self') só aceita arquivos externos.
  vite: { build: { assetsInlineLimit: 0 } },
});
