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
    setupFiles: ["allure-vitest/setup"],
    reporters: [
      "default",
      [
        "allure-vitest/reporter",
        {
          resultsDir: "allure-results",
          environmentInfo: {
            framework: "vitest",
            app: "exlathena-careers",
            node_version: process.version,
          },
          globalLabels: {
            layer: "unit",
            project: "exlathena-careers",
          },
        },
      ],
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
