import { describe, expect, it, beforeEach } from "vitest";

import { fastGapMs, noteAnswer, paceTempo, quickWindowMs, resetPace, setPaceLoad, tickPace } from "../web/src/ui/pace";

describe("pace", () => {
  beforeEach(() => {
    resetPace();
  });

  it("gives later topics a longer quick window", () => {
    expect(quickWindowMs(1)).toBe(3500);
    expect(quickWindowMs(14)).toBeGreaterThan(quickWindowMs(1));
  });

  it("lets a slower two-digit answer count as more pace than the same gap on one digit", () => {
    const one = { tierId: "arithmetic" as const, op: "add" as const, digits: 1 };
    const two = { tierId: "arithmetic" as const, op: "add" as const, digits: 2 };
    const roots = { tierId: "roots" as const };
    expect(fastGapMs(one)).toBe(700);
    expect(fastGapMs(two)).toBeGreaterThan(fastGapMs(one));
    expect(fastGapMs({ tierId: "arithmetic", op: "mul", digits: 2 })).toBeGreaterThan(fastGapMs(two));
    expect(fastGapMs(roots)).toBeLessThan(fastGapMs(two));
    expect(paceTempo(3200, two)).toBeGreaterThan(paceTempo(3200, one));
    expect(paceTempo(3200, two)).toBeGreaterThan(paceTempo(3200, roots));
  });

  it("does not drain tempo while a two-digit answer is still a normal think", () => {
    setPaceLoad({ tierId: "arithmetic", op: "add", digits: 2 });
    noteAnswer(true, 1, 0);
    let moving = noteAnswer(true, 1, 1800);
    for (let now = 3600; now <= 9000; now += 1800) moving = noteAnswer(true, 1, now);
    const peaked = moving.tempo;
    let during = moving;
    for (let now = 9200; now <= 11000; now += 250) during = tickPace(now);
    expect(during.tempo).toBeGreaterThan(peaked * 0.9);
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

  it("counts seven steady answers after the rings appear, and a miss or a stall clears them", () => {
    noteAnswer(true, 1, 0);
    const opened = noteAnswer(true, 1, 1000);
    expect(opened.bloom).toBe(true);
    expect(opened.steady).toBe(0);
    let run = opened;
    for (let step = 1; step <= 7; step += 1) run = noteAnswer(true, 1, 1000 + step * 1000);
    expect(run.steady).toBe(7);
    expect(noteAnswer(false, 1, 9000).steady).toBe(0);
    noteAnswer(true, 1, 10000);
    noteAnswer(true, 1, 11000);
    expect(noteAnswer(true, 1, 26000).steady).toBe(0);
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
