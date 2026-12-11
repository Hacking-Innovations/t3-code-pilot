import { defineConfig, devices } from "@playwright/test";

// E2E specs: tests/**/*.spec.ts. Run with `pnpm test:e2e` (needs `npx playwright install chromium` once).
// BASE_URL points at a preview; defaults to a local `pnpm dev`.
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "phone", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});
