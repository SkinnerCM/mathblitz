import { defineConfig } from "vite";

/**
 * GitHub project Pages is served at /<repo>/.
 * actions/configure-pages sets BASE_PATH with no trailing slash.
 * GITHUB_REPOSITORY is "owner/repo" on Actions.
 * A local production build falls back to this repo (SkinnerCM/mathblitz).
 * The dev server keeps a relative base so local URLs stay unchanged.
 */
function githubPagesBase(): string {
  const fromEnv = (process.env.BASE_PATH ?? "").trim();
  const fromRepo = process.env.GITHUB_REPOSITORY?.split("/")[1]?.trim() ?? "";
  const raw = fromEnv || (fromRepo ? `/${fromRepo}` : "/mathblitz");
  const name = raw.replace(/^\/+|\/+$/g, "");
  if (name === "" || name === "." || name.endsWith(".github.io")) return "/";
  return `/${name}/`;
}

export default defineConfig(({ command }) => ({
  base: command === "build" ? githubPagesBase() : "./",
  server: {
    port: 5173,
    fs: { allow: [".."] },
  },
}));
