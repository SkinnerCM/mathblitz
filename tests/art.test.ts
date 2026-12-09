import { describe, expect, it } from "vitest";

import { welcomeArtGeometry } from "../web/src/art";

describe("welcome art", () => {
  it("draws the splash from fixed lines instead of font glyphs", () => {
    const art = welcomeArtGeometry();
    expect(art.viewBox).toBe("0 0 588 342");
    expect(art.strokes.some((stroke) => stroke.includes("‾"))).toBe(false);
    expect(art.strokes).toContain("M 306 0 V 342");
    expect(art.strokes).toContain("M 402 72 H 534");
    expect(art.strokes).toContain("M 414 243 H 522 V 261 H 414 Z");
    const times = art.strokes.filter((stroke) => stroke.startsWith("M 182 "));
    expect(times).toHaveLength(1);
    const dots = art.strokes.filter((stroke) => stroke.includes(" A "));
    expect(dots).toHaveLength(2);
    expect(dots.every((stroke) => stroke.includes("M 456 "))).toBe(true);
    expect(art.strokes.some((stroke) => stroke.includes(" Q "))).toBe(false);
  });
});
