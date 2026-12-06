import { defineConfig, devices } from "@playwright/test";

// Roda contra o site já construído (astro preview). O snapshot precisa existir: `npm run snapshot:exemplo` na raiz.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  use: { baseURL: "http://127.0.0.1:4321", ...devices["Desktop Chrome"] },
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4321",
    url: "http://127.0.0.1:4321",
    reuseExistingServer: !process.env["CI"],
    timeout: 240_000,
  },
});
