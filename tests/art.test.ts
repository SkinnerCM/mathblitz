import { describe, expect, it } from "vitest";

import { welcomeArtGeometry } from "../web/src/art";

describe("welcome art", () => {
  it("draws the splash from fixed lines instead of font glyphs", () => {
    const art = welcomeArtGeometry();
    expect(art.viewBox).toBe("0 0 588 342");
    expect(art.strokes.some((stroke) => stroke.includes("‾"))).toBe(false);
    expect(art.strokes).toContain("M 306 0 V 342");
    expect(art.strokes.filter((stroke) => stroke.includes(" L "))).toHaveLength(28);
    expect(art.strokes.filter((stroke) => stroke.includes(" Q "))).toHaveLength(4);
  });
});
