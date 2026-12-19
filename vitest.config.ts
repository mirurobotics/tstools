import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    coverage: {
      include: ["src/**/*.ts"],
      exclude: ["src/main.ts", "src/services/lint/eslint.config.ts"],
      reporter: ["text"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
