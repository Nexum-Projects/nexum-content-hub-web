import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "") } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      experimentalAstAwareRemapping: true,
      reporter: ["text-summary", "lcov"],
      include: ["app/**", "components/**", "lib/**", "utils/**", "proxy.ts"],
      exclude: ["**/*.test.{ts,tsx}"],
    },
  },
});
