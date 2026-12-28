import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    environment: "node",
    minWorkers: 1,
    maxWorkers: 1,
    include: ["tests/database/**/*.test.ts"],
    testTimeout: 30000,
  },
});
