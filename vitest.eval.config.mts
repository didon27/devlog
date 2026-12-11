import { defineConfig } from "vitest/config";
import path from "node:path";

// Евали агентів: кейси реєструються по папках evals/<agent>/*.eval.ts.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { environment: "node", include: ["evals/**/*.eval.ts"] },
});
