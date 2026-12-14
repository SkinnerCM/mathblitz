import { describe, expect, it } from "vitest";
import { likeTermsBaseline, shapeBand } from "../web/src/ui/motion";

describe("geometry shape band", () => {
  it("keeps the desktop band when it already clears the question and the answer", () => {
    const band = shapeBand(800, 0.24, 0.28, 140, 110);
    expect(band.top).toBeCloseTo(192);
    expect(band.height).toBeCloseTo(384);
  });

  it("lifts a phone figure out of the keypad", () => {
    const height = 844;
    const keypad = 260;
    const band = shapeBand(height, 0.24, 0.28, 72, keypad + 64);
    expect(band.top).toBe(72);
    expect(band.top + band.height).toBeLessThanOrEqual(height - keypad);
    expect(band.height).toBeGreaterThan(300);
  });

  it("drops below a question that sits on the old band", () => {
    const band = shapeBand(844, 0.24, 0.28, 280, 320);
    expect(band.top).toBeGreaterThanOrEqual(280);
    expect(band.top + band.height).toBeLessThanOrEqual(844 - 320);
  });
});

describe("like terms baseline", () => {
  it("stays put on a tall phone when the question already clears the brace", () => {
    const size = 42;
    const y = likeTermsBaseline(844, size, 452, true);
    expect(y).toBeCloseTo(844 * 0.42);
    expect(y + size * 0.72 + 26).toBeLessThan(452);
  });

  it("lifts the expression when the question is pushed into the brace", () => {
    const size = 42;
    const questionTop = 308;
    const y = likeTermsBaseline(700, size, questionTop, true);
    expect(y).toBeLessThan(700 * 0.42);
    expect(y + size * 0.72 + 26).toBeLessThanOrEqual(questionTop - 16);
  });

  it("keeps the desktop baseline", () => {
    expect(likeTermsBaseline(800, 42, 120, false)).toBeCloseTo(800 * 0.48);
  });
});
