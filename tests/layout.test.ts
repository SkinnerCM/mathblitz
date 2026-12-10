import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { phoneBalanceLines, showsBalance } from "../web/src/ui/visuals";
import type { VisualSpec } from "../web/src/types";

const style = readFileSync(
  fileURLToPath(new URL("../web/src/style.css", import.meta.url)),
  "utf8",
);

describe("responsive layout", () => {
  it("never enables horizontal scrolling", () => {
    expect(style).not.toMatch(/overflow(?:-x)?\s*:\s*(?:auto|scroll)\b/);
  });

  it("keeps WebKit scrollbar styling on actual scrollers", () => {
    expect(style).toMatch(/\.scroll::\-webkit-scrollbar/);
    expect(style).toMatch(/\.terminal::\-webkit-scrollbar/);
    expect(style).not.toMatch(/(?:^|\n)\s*::\-webkit-scrollbar/);
  });

  it("keeps the touch pre-algebra question readable and reserves landscape keypad space", () => {
    expect(style).toMatch(
      /body\.touch-input\.is-centered\[data-play="pre-algebra"\][\s\S]{0,700}color:\s*#05070b/,
    );
    expect(style).toMatch(
      /@media\s*\(orientation:\s*landscape\)\s*and\s*\(max-height:\s*520px\)[\s\S]*body\.touch-input\.is-centered \.keypad[\s\S]*right:\s*0/,
    );
  });
});

describe("touch pre-algebra balance fallback", () => {
  const evaluate: VisualSpec = {
    kind: "balance",
    left: "x = 4",
    right: "3x - 2",
    caption: "evaluate",
  };
  const orderOfOperations: VisualSpec = {
    kind: "balance",
    left: "11 + 3 × 6",
    right: "?",
    caption: "order of operations",
  };
  const oneStep: VisualSpec = {
    kind: "balance",
    left: "3x - 2",
    right: "10",
    caption: "one-step equation",
  };

  it("hides only the balance figure on touch", () => {
    expect(showsBalance(true, "balance")).toBe(false);
    expect(showsBalance(false, "balance")).toBe(true);
    expect(showsBalance(true, "shape")).toBe(true);
    expect(showsBalance(true, undefined)).toBe(true);
  });

  it("keeps the full balance problem visible as text on touch", () => {
    expect(phoneBalanceLines(true, evaluate)).toEqual(["x = 4", "3x - 2 = ?"]);
    expect(phoneBalanceLines(true, orderOfOperations)).toEqual(["11 + 3 \\times 6 = ?"]);
    expect(phoneBalanceLines(true, oneStep)).toEqual(["3x - 2 = 10", "x = ?"]);
    expect(phoneBalanceLines(false, evaluate)).toBeNull();
  });
});
