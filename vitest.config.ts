import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.{test,spec}.ts"],
    exclude: [
      "**/node_modules/**",
      "**/.next/**",
      "**/qa-audit/**",
      "**/e2e/**",
      "**/infra/cdk.out/**",
    ],
    // Local object store shares `.data/careers` — avoid cross-file races
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
