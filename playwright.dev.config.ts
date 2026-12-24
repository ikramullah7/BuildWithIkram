import { defineConfig } from "@playwright/test";
import exportedSite from "./playwright.config";

export default defineConfig({
  ...exportedSite,
  use: { ...exportedSite.use, baseURL: "http://127.0.0.1:3000" },
  testDir: "tests/dev",
  testMatch: "**/*.dev.ts",
  webServer: {
    command: "npm run dev -- --port 3000",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
