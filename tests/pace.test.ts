import { describe, expect, it, beforeEach } from "vitest";

import { fastGapMs, noteAnswer, paceTempo, quickWindowMs, resetPace, setPaceLoad, setPaceMomentum, setPaceTesting, setPaceTouch, tickPace } from "../web/src/ui/pace";

describe("pace", () => {
  beforeEach(() => {
    resetPace();
    setPaceTouch(false);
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

  it("counts a phone-paced answer once touch pace is on", () => {
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 12000);
    expect(noteAnswer(true, 1, 24000).steady).toBe(0);
    resetPace();
    setPaceTouch(true);
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 12000);
    const phone = noteAnswer(true, 1, 24000);
    expect(phone.bloom).toBe(true);
    expect(phone.steady).toBe(1);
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

  it("counts seven steady answers after the rings appear, and a miss or a stall steps them back", () => {
    noteAnswer(true, 1, 0);
    const opened = noteAnswer(true, 1, 1000);
    expect(opened.bloom).toBe(true);
    expect(opened.steady).toBe(0);
    let run = opened;
    for (let step = 1; step <= 7; step += 1) run = noteAnswer(true, 1, 1000 + step * 1000);
    expect(run.steady).toBe(7);
    const missed = noteAnswer(false, 1, 9000);
    expect(missed.steady).toBeGreaterThan(0);
    expect(missed.steady).toBeLessThan(run.steady);
    noteAnswer(true, 1, 10000);
    noteAnswer(true, 1, 11000);
    const stalled = noteAnswer(true, 1, 26000);
    expect(stalled.steady).toBeGreaterThan(0);
    expect(stalled.steady).toBeLessThan(9);
  });

  it("holds momentum through a brief pause, then gently decays it during a longer idle", () => {
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 800);
    let hot = noteAnswer(true, 1, 1600);
    for (let step = 1; step <= 39; step += 1) hot = noteAnswer(true, 1, 1600 + step * 800);
    const before = hot.steady;

    expect(tickPace(1600 + 39 * 800 + 1000).steady).toBe(before);
    let faded = before;
    for (let now = 1600 + 39 * 800 + 2250; now <= 1600 + 39 * 800 + 9000; now += 250) {
      faded = tickPace(now).steady;
    }
    expect(faded).toBeGreaterThan(0);
    expect(faded).toBeLessThan(before);
  });

  it("makes test mode climb quickly and never retreat on a miss or an idle", () => {
    setPaceTesting(true);
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 800);
    let hot = noteAnswer(true, 1, 1600);
    for (let step = 2; step <= 8; step += 1) hot = noteAnswer(true, 1, 1600 + step * 800);
    expect(hot.steady).toBeGreaterThanOrEqual(28);

    const missed = noteAnswer(false, 1, 8000);
    expect(missed.steady).toBe(hot.steady);
    expect(tickPace(20000).steady).toBe(hot.steady);
  });

  it("builds a later-topic streak from slow answers", () => {
    setPaceLoad({ tierId: "linear-algebra" });
    noteAnswer(true, 10, 0);
    noteAnswer(true, 10, 60000);
    let run = noteAnswer(true, 10, 120000);
    expect(run.steady).toBe(1);
    expect(paceTempo(60000, { tierId: "linear-algebra" })).toBeGreaterThan(0.16);
    run = noteAnswer(true, 10, 180000);
    run = noteAnswer(true, 10, 240000);
    expect(run.steady).toBe(3);
  });

  it("on easy, a miss trims three from the streak instead of clearing it", () => {
    setPaceMomentum("easy");
    setPaceLoad({ tierId: "linear-algebra" });
    noteAnswer(true, 10, 0);
    noteAnswer(true, 10, 20000);
    noteAnswer(true, 10, 40000);
    noteAnswer(true, 10, 60000);
    noteAnswer(true, 10, 80000);
    noteAnswer(true, 10, 100000);
    noteAnswer(true, 10, 120000);
    const run = noteAnswer(true, 10, 140000);
    expect(run.steady).toBe(6);
    const missed = noteAnswer(false, 10, 145000);
    expect(missed.steady).toBe(3);
    expect(missed.energy).toBeGreaterThan(0);
  });

  it("holds the streak through a short hesitation, then steps down one stage at a time", () => {
    setPaceMomentum("easy");
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 800);
    let run = noteAnswer(true, 1, 1600);
    for (let step = 1; step <= 140; step += 1) run = noteAnswer(true, 1, 1600 + step * 800);
    const high = run.steady;
    expect(high).toBeGreaterThan(126 * 0.7);
    const hesitated = noteAnswer(true, 1, 1600 + 140 * 800 + 800 + 1500);
    expect(hesitated.steady).toBe(high + 1);

    const eased = noteAnswer(true, 1, 1600 + 140 * 800 + 800 + 1500 + 800 + 5000);
    expect(eased.steady).toBeLessThan(126 * 0.7);
    expect(eased.steady).toBeGreaterThanOrEqual(84 * 0.7);

    setPaceMomentum("medium");
    resetPace();
    noteAnswer(true, 1, 0);
    noteAnswer(true, 1, 800);
    run = noteAnswer(true, 1, 1600);
    for (let step = 1; step <= 140; step += 1) run = noteAnswer(true, 1, 1600 + step * 800);
    const peaked = run.steady;
    const at = 1600 + 140 * 800;
    const brief = noteAnswer(true, 1, at + 800 + 1500);
    expect(brief.steady).toBe(peaked + 1);
    const dropped = noteAnswer(true, 1, at + 800 + 1500 + 20000);
    expect(dropped.steady).toBeLessThan(84);
    expect(dropped.steady).toBeGreaterThanOrEqual(42);
  });

  it("steps a later streak down when the gap runs long, and a miss steps back", () => {
    setPaceLoad({ tierId: "linear-algebra" });
    noteAnswer(true, 10, 0);
    noteAnswer(true, 10, 20000);
    noteAnswer(true, 10, 40000);
    noteAnswer(true, 10, 60000);
    const run = noteAnswer(true, 10, 80000);
    expect(run.steady).toBe(3);
    const slower = noteAnswer(true, 10, 80000 + 90000);
    expect(slower.steady).toBe(2);
    const missed = noteAnswer(false, 10, 80000 + 90000 + 500);
    expect(missed.steady).toBeGreaterThan(0);
    expect(missed.steady).toBeLessThan(slower.steady);

    noteAnswer(true, 10, 400000);
    noteAnswer(true, 10, 420000);
    noteAnswer(true, 10, 440000);
    expect(noteAnswer(true, 10, 440000 + 600000).steady).toBe(0);
  });

  it("does not drain a later topic during a minute of thinking", () => {
    setPaceLoad({ tierId: "linear-algebra" });
    noteAnswer(true, 10, 0);
    const hot = noteAnswer(true, 10, 20000);
    let during = hot;
    for (let now = 20250; now <= 70000; now += 250) during = tickPace(now);
    expect(during.tempo).toBeGreaterThan(hot.tempo * 0.9);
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
