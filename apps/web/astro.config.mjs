import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://achadao.pages.dev",
  output: "static",
  build: { inlineStylesheets: "never" },
});
