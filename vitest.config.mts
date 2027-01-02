import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      // La cobertura pide las rutas con corchetes (`[projectId]`) codificadas y sin esto las omite.
      name: "decode-bracket-paths",
      enforce: "pre",
      resolveId: (id) => (id.includes("%5B") ? decodeURIComponent(id) : undefined),
    },
  ],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "") } },
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    testTimeout: 15_000,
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
