import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const texPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/ui/tex.ts");

function loadKatexSource(): string {
  const source = readFileSync(texPath, "utf8");
  const start = source.indexOf("export function loadKatex");
  const end = source.indexOf("function formulaOf");
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("first formula paint", () => {
  it("does not wait on a KaTeX font download before the first problem can render", () => {
    const fn = loadKatexSource();
    expect(fn).not.toMatch(/document\.fonts\.load/);
    expect(fn).toMatch(/import\("katex"\)/);
  });
});
