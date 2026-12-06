import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(__dirname, "."),
    },
  },
  test: {
    fileParallelism: false,
    hookTimeout: 45_000,
    testTimeout: 30_000,
  },
});
