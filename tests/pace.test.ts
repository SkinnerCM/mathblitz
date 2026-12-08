import { describe, expect, it, beforeEach } from "vitest";

import { noteAnswer, quickWindowMs, resetPace, tickPace } from "../web/src/ui/pace";

describe("pace", () => {
  beforeEach(() => {
    resetPace();
  });

  it("gives later topics a longer quick window", () => {
    expect(quickWindowMs(1)).toBe(3500);
    expect(quickWindowMs(14)).toBeGreaterThan(quickWindowMs(1));
  });

  it("stays asleep until three quick correct answers", () => {
    expect(noteAnswer(true, 1, 0).awake).toBe(false);
    expect(noteAnswer(true, 1, 1000).awake).toBe(false);
    const woke = noteAnswer(true, 1, 2000);
    expect(woke.awake).toBe(true);
    expect(woke.energy).toBeGreaterThan(0.2);
  });

  it("does not wake on slow answers", () => {
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 20000);
    expect(noteAnswer(true, 1, 40000).awake).toBe(false);
  });

  it("lets a miss break the run and lower the energy", () => {
    noteAnswer(true, 1, 0);
    const hot = noteAnswer(true, 1, 800);
    const cooled = noteAnswer(false, 1, 1200);
    expect(cooled.awake).toBe(false);
    expect(cooled.energy).toBeLessThan(hot.energy);
    expect(noteAnswer(true, 1, 1600).awake).toBe(false);
  });

  it("eases energy down during a pause and stays awake", () => {
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 1000);
    const woke = noteAnswer(true, 1, 2000);
    let faded = woke;
    for (let now = 2000; now <= 14000; now += 250) faded = tickPace(now);
    expect(faded.awake).toBe(true);
    expect(faded.energy).toBeLessThan(woke.energy);
  });
});
