import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { phoneBalanceLines, showsBalance } from "../web/src/ui/visuals";
import type { VisualSpec } from "../web/src/types";

const style = readFileSync(
  fileURLToPath(new URL("../web/src/style.css", import.meta.url)),
  "utf8",
);
const motion = readFileSync(
  fileURLToPath(new URL("../web/src/ui/motion.ts", import.meta.url)),
  "utf8",
);

describe("music note", () => {
  it("fades in over 4 seconds and keeps its size", () => {
    expect(style).toMatch(/#music-note\s*\{[^}]*opacity:\s*0/);
    expect(style).toMatch(/#music-note\s*\{[^}]*transition:\s*opacity\s+4s\s+ease-in-out/);
    expect(style).toMatch(/#music-note\s*\{[^}]*width:\s*104px/);
    expect(style).toMatch(/#music-note\s*\{[^}]*height:\s*84px/);
    expect(style).toMatch(
      /body\.is-awake #music-note:not\(\[hidden\]\)\s*\{[^}]*pointer-events:\s*auto/,
    );
    expect(style).toMatch(
      /body\.is-awake #music-note\.is-shown:not\(\[hidden\]\)\s*\{[^}]*opacity:\s*1/,
    );
    expect(style).toMatch(/\.music-cloud\s*\{[^}]*inset:\s*-16px/);
    expect(style).toMatch(/\.music-glyph\s*\{[^}]*width:\s*64px[^}]*height:\s*64px/);
  });
});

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
    expect(style).toMatch(
      /body\.touch-input\.is-centered:not\(\[data-play="linear-algebra"\]\):not\(:has\(\.live-canvas\)\) \.composer[\s\S]{0,280}position:\s*relative/,
    );
    expect(style).toMatch(/body\.is-centered \.composer > input \{[\s\S]{0,360}color:\s*#1a1f27/);
    expect(style).not.toMatch(/body\.touch-input\.is-centered \.composer > input \{[\s\S]{0,220}color:\s*#05070b/);
    expect(style).toMatch(
      /body\.touch-input\.is-centered\[data-play="pre-algebra"\]:has\(\.live-canvas\) \.composer[\s\S]{0,240}top:\s*min\(/,
    );
    expect(style).toMatch(/#scroll\[data-mode="menu"\]\) \.status[\s\S]{0,180}opacity:\s*0/);
    expect(style).not.toMatch(/body\.touch-input\.streak-bright \.status[\s\S]{0,240}color:\s*#05070b/);
    expect(style).toMatch(/body\.touch-input \.streak-fx \{[^}]*mask-image:\s*none/);
    expect(style).toMatch(
      /body\.touch-input:not\(\.is-centered\) \.scroll\[data-mode="prompt"\][\s\S]{0,180}padding-bottom:\s*0/,
    );
    expect(style).toMatch(/#scroll\[data-mode="menu"\]\) \.streak\.is-on \.streak-count[\s\S]{0,120}opacity:\s*0/);
    expect(style).not.toMatch(/data-play="pre-algebra"\] \.scroll \{[^}]*top:\s*max\(0\.4rem/);
  });

  it("lights the answer line when the answer is right, not the question block", () => {
    expect(style).toMatch(
      /body\.is-centered\.is-right \.composer > input,[\s\S]{0,240}#3ddc84/,
    );
    expect(style).toMatch(
      /body\.is-centered\.is-right \.composer \.answer-grid input,[\s\S]{0,280}#3ddc84/,
    );
    expect(style).toMatch(
      /body\.is-centered\.is-wrong \.answer-grid:not\(\[hidden\]\) \{[^}]*rgba\(255, 90, 106/,
    );
    expect(style).not.toMatch(/body\.is-centered\.is-right \.log[\s,{]/);
    expect(style).not.toMatch(/body\.is-centered\.is-wrong \.log[\s,{]/);
  });

  it("parks a multivariable question above the 3D surface", () => {
    expect(motion).toMatch(/live-canvas scene-surface/);
    expect(style).toMatch(
      /body\.is-centered\[data-play="multivariable"\]:has\(\.scene-surface\) \.scroll \{[^}]*background:\s*none/,
    );
    expect(style).toMatch(
      /body\.is-centered\[data-play="multivariable"\]:has\(\.scene-surface\) \.scroll \{[^}]*env\(safe-area-inset-top, 0px\) \+ 3\.25rem\)/,
    );
    expect(style).toMatch(
      /body\.is-centered\[data-play="multivariable"\]:has\(\.scene-surface\) \.stage \{[^}]*flex:\s*1 1 auto/,
    );
  });

  it("keeps the black cloud outside the white question glyphs", () => {
    expect(style).toMatch(
      /body\.is-centered:has\(\.live-canvas\):not\(\[data-play="roots"\]\) \.log,[\s\S]{0,700}1px 0 0 #000/,
    );
    expect(style).not.toMatch(
      /body\.is-centered:has\(\.live-canvas\):not\(\[data-play="roots"\]\) \.log,[\s\S]{0,700}0 0 1px/,
    );
    expect(style).not.toMatch(/-webkit-text-stroke:\s*0\.9px/);
    expect(style).not.toMatch(/body\.is-centered:has\(\.live-canvas\):not\(\[data-play="roots"\]\) \.log::before/);
    expect(style).toMatch(
      /body\.touch-input\.is-centered\[data-play="pre-algebra"\]:has\(\.live-canvas\) \.log,[\s\S]{0,500}text-shadow:\s*none/,
    );
  });

  it("puts a thin black cloud behind the white menu text", () => {
    expect(style).toMatch(
      /body:has\(#scroll\[data-mode="menu"\]\) \.log,[\s\S]{0,420}text-shadow:[\s\S]{0,160}0 0 8px rgba\(0, 0, 0, 0\.4\)/,
    );
    expect(style).toMatch(
      /body:has\(#scroll\[data-cloud\]\) \.log,[\s\S]{0,360}0 0 8px rgba\(0, 0, 0, 0\.4\)/,
    );
  });

  it("drops the phone trig label below the score line", () => {
    expect(style).toMatch(
      /body\.touch-input\.is-centered\[data-play="trigonometry"\]:has\(\.live-canvas\) \.scroll \{[^}]*top:\s*calc\(max\(12px, env\(safe-area-inset-top\)\) \+ 2\.25rem\)/,
    );
  });

  it("keeps phone function lines above the keypad", () => {
    expect(style).toMatch(
      /body\.touch-input\.is-centered \.math\.fn-f,[\s\S]{0,160}padding-block:\s*12px/,
    );
    expect(style).toMatch(
      /body\.touch-input\.is-centered:has\(\.live-canvas\) \.scroll \{[^}]*justify-content:\s*flex-start/,
    );
  });

  it("lets the blue and gold problem glow fade above and below the line", () => {
    expect(style).toMatch(/body\.is-centered \.math\.fn-f \{[\s\S]{0,280}padding-block:\s*44px/);
    expect(style).toMatch(/body\.is-centered \.math\.fn-g \{[\s\S]{0,180}padding-block:\s*44px/);
    expect(style).toMatch(/drop-shadow\(0 0 12px rgba\(142, 200, 255, 0\.45\)\)/);
    expect(style).toMatch(/drop-shadow\(0 0 12px rgba\(255, 210, 122, 0\.45\)\)/);
  });

  it("hides the on-screen pad while the phone keyboard is open", () => {
    expect(style).toMatch(
      /body\.touch-input\.keyboard-open \.keypad \{[^}]*display:\s*none/,
    );
  });

  it("keeps phone pre-algebra and algebra type large enough", () => {
    expect(style).toMatch(
      /body\.touch-input\.is-centered \.math \{[^}]*font-size:\s*clamp\(30px, 8vw, 44px\)/,
    );
    expect(style).toMatch(
      /body\.touch-input\.is-centered \.log \{[^}]*font-size:\s*clamp\(22px, 5\.8vw, 32px\)/,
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
