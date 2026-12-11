import { defineConfig } from "vitest/config";

// Lane D concurrency tests (pnpm test:race). They need a database; see tests/race.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["tests/race/**/*.test.ts"],
    environment: "node",
    testTimeout: 60_000,
    passWithNoTests: true,
  },
});
