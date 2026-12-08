import { defineConfig } from "@playwright/test";

// Daily site monitor (M12). A check counts as failed only when it fails twice.
export default defineConfig({
  testDir: "./monitor",
  testMatch: "checks.spec.ts",
  retries: 1,
  workers: 4,
  timeout: 90_000,
  reporter: [
    ["json", { outputFile: "monitor/results.json" }],
    ["list"],
  ],
  use: { headless: true },
});
