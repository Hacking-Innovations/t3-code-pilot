import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Unit/integration tests: tests/**/*.test.ts(x).
// Excluded: tests/race (pnpm test:race), *.spec.ts (Playwright), verify/ (pnpm verify).
export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    exclude: ["tests/race/**", "**/node_modules/**", "verify/**"],
    environment: "node",
    passWithNoTests: true,
  },
});
