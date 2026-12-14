import { describe, expect, it } from "vitest";

import {
  SINGULARITY_SPIT_MS,
  SINGULARITY_SUCK_MS,
  TEASE_AT,
  createTease,
  makeSuckClock,
  suckFront,
  suckPoint,
  noteCorrect,
  resetTease,
  ringSuckPoint,
  suckFrame,
  teaseKeepsPlaying,
} from "../web/src/ui/singularity";

function advance(state: ReturnType<typeof createTease>, answers: number) {
  let current = state;
  let fire = false;
  for (let index = 0; index < answers; index += 1) {
    const result = noteCorrect(current);
    current = result.state;
    fire = result.fire;
  }
  return { state: current, fire };
}

describe("singularity tease session state", () => {
  it("uses a four-second fall and a two-second return", () => {
    expect(SINGULARITY_SUCK_MS).toBe(4000);
    expect(SINGULARITY_SPIT_MS).toBe(2000);
  });

  it("never scales, filters, or fades the picture (the motion is the inside-out front)", () => {
    // Accepted contract 64045/64061: a uniform scale is what flattened the disc.
    for (const t of [0, 0.25, 0.5, 0.7, 0.875, 1]) {
      expect(suckFrame(t)).toEqual({ scale: 1, rotateDeg: 0, pinch: 0, opacity: 1, blurPx: 0 });
    }
  });

  // ringSuckPoint is what gyro.ts and motion.ts actually draw through.
  it("ring points: unchanged at t=0, outer points wait while inner ones fall, all on the center at t=1", () => {
    const center = { x: 640, y: 400 };
    const reach = 400;
    const inner = { x: 740, y: 400 };
    const outer = { x: 1000, y: 400 };
    expect(ringSuckPoint(0, outer, center, reach)).toEqual(outer);
    // t=0.4: front at about 188 px. The inner point (r=100) is in; the outer (r=360) has not moved.
    expect(ringSuckPoint(0.4, inner, center, reach)).toEqual(center);
    expect(ringSuckPoint(0.4, outer, center, reach)).toEqual(outer);
    for (const p of [inner, outer, { x: 640, y: -500 }, { x: 2400, y: 1300 }]) {
      const done = ringSuckPoint(1, p, center, reach);
      expect(Math.hypot(done.x - center.x, done.y - center.y)).toBeLessThan(1e-6);
    }
  });

  it("ring points move straight in along their own ray (no twist)", () => {
    const center = { x: 640, y: 400 };
    const p = { x: 900, y: 150 };
    const a0 = Math.atan2(p.y - center.y, p.x - center.x);
    for (const t of [0.6, 0.8, 0.9, 0.95]) {
      const q = ringSuckPoint(t, p, center, 400);
      if (Math.hypot(q.x - center.x, q.y - center.y) < 1e-6) continue;
      expect(Math.atan2(q.y - center.y, q.x - center.x)).toBeCloseTo(a0, 9);
    }
  });

  it("pulls screen points, including ones off the edge, into the center", () => {
    const clock = makeSuckClock(800, 600);
    expect(suckPoint(0, 520, 300, clock)).toEqual({ x: 520, y: 300 });
    // Off the top edge: still in place early, partly in later, on the center at the end.
    expect(suckPoint(0.1, 400, -80, clock)).toEqual({ x: 400, y: -80 });
    const late = suckPoint(0.95, 400, -80, clock);
    expect(late.y).toBeGreaterThanOrEqual(-80);
    expect(late.y).toBeLessThanOrEqual(300);
    const done = suckPoint(1, 900, -200, clock);
    expect(Math.hypot(done.x - 400, done.y - 300)).toBeLessThan(1e-6);
  });

  it("sweeps the front outward without braking or stepping back", () => {
    const clock = makeSuckClock(1280, 800);
    let prev = suckFront(0, clock);
    for (let i = 1; i <= 400; i += 1) {
      const next = suckFront(i / 400, clock);
      expect(next).toBeGreaterThan(prev);
      prev = next;
    }
  });

  it("fires on the 35th correct answer and not before", () => {
    expect(TEASE_AT).toBe(35);
    expect(advance(createTease(), 34)).toEqual({
      state: { correct: 34, teased: false },
      fire: false,
    });
    expect(advance(createTease(), 35)).toEqual({
      state: { correct: 35, teased: true },
      fire: true,
    });
  });

  it("fires only once even when play continues after the reversal", () => {
    const atThreshold = advance(createTease(), 35).state;
    const next = noteCorrect(atThreshold);
    expect(next).toEqual({ state: { correct: 36, teased: true }, fire: false });

    const later = advance(next.state, 34);
    expect(later).toEqual({ state: { correct: 70, teased: true }, fire: false });
  });

  it("clears the count on the menu and keeps a suck that already fired", () => {
    expect(resetTease()).toEqual({ correct: 0, teased: false });
    expect(noteCorrect(resetTease())).toEqual({
      state: { correct: 1, teased: false },
      fire: false,
    });

    const seen = advance(createTease(), 35).state;
    const menu = resetTease(seen);
    expect(menu).toEqual({ correct: 0, teased: true });
    expect(advance(menu, 35)).toEqual({
      state: { correct: 35, teased: true },
      fire: false,
    });
    expect(advance(createTease(true), 35).fire).toBe(false);
  });

  it("still fires on a later topic when the suck has not happened", () => {
    const partial = advance(createTease(), 20).state;
    const menu = resetTease(partial);
    expect(menu).toEqual({ correct: 0, teased: false });
    expect(advance(menu, 35).fire).toBe(true);
  });

  it("maps the card choices to staying or returning to the menu", () => {
    expect(teaseKeepsPlaying("stay")).toBe(true);
    expect(teaseKeepsPlaying("done")).toBe(false);
  });
});
