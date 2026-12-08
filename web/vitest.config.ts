import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const webDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(webDir, "..");

// Vite dev/build keep using vite.config.ts (root = web/). This file is tests only,
// so its root can be the repo, where tests/ lives next to web/.
export default defineConfig({
  root: repoRoot,
  resolve: {
    alias: {
      katex: path.join(webDir, "node_modules/katex"),
    },
  },
  server: {
    fs: { allow: [repoRoot, webDir] },
  },
  test: {
    include: ["tests/**/*.{test,spec}.ts"],
    passWithNoTests: true,
    environment: "node",
  },
});
