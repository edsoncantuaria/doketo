import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:4189", locale: "pt-BR" },
  webServer: {
    command: "npm run build && rm -rf /tmp/exvia-e2e && PORT=4189 EXVIA_DB=/tmp/exvia-e2e/exvia.db EXVIA_DATA=/tmp/exvia-e2e PIX_KEY=empresa@exemplo.com.br PIX_WEBHOOK_SECRET=segredo-e2e node dist/main.js",
    url: "http://127.0.0.1:4189/api/health",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
