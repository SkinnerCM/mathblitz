import { describe, expect, it } from "vitest";
import { fitScale, questionScale, typeFloorPx } from "../web/src/ui/tex";

describe("question type size", () => {
  it("keeps phone type at a readable floor", () => {
    expect(typeFloorPx(true)).toBe(24);
    expect(typeFloorPx(false)).toBe(10);
  });

  it("does not crush a question that sits below the top band", () => {
    expect(questionScale(420, 520, 80, 180, true)).toBe(1);
    expect(questionScale(420, 520, 80, 180, false)).toBe(1);
  });

  it("scales a formula that is still wider than the screen", () => {
    expect(fitScale(200, 400)).toBe(1);
    expect(fitScale(400, 200)).toBeCloseTo(198 / 400);
    expect(fitScale(0, 200)).toBe(1);
    expect(fitScale(80, 8)).toBe(1);
  });

  it("stops a phone question in the top band from shrinking to a sliver", () => {
    expect(questionScale(40, 280, 200, 180, true)).toBe(0.85);
    expect(questionScale(40, 160, 90, 180, true)).toBe(1);
    expect(questionScale(40, 280, 200, 180, false)).toBeCloseTo(0.7);
  });
});
