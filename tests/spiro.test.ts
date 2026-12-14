import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import * as motion from "../web/src/ui/motion";

// Operator (2026-12-13): the three-leaf (later four-leaf) spirograph "doesn't
// move. It doesn't rotate... Everything else is moving." Cause: paintSpiro added
// spin to the curve PARAMETER. A closed epicycloid traced from a shifted start
// is the same set of points, so the shape never turned. The spin must rotate it.
type Pt = { x: number; y: number };
const spiroPoint = (motion as unknown as {
  spiroPoint?: (angle: number, loops: number, spin: number) => Pt;
}).spiroPoint;

const rotate = (p: Pt, a: number): Pt => ({
  x: p.x * Math.cos(a) - p.y * Math.sin(a),
  y: p.x * Math.sin(a) + p.y * Math.cos(a),
});

describe("spirograph rotates with spin", () => {
  it("exports spiroPoint(angle, loops, spin) in unit coordinates around the origin", () => {
    expect(typeof spiroPoint).toBe("function");
  });

  it.each([3, 4, 5])("spin turns the whole %i-loop curve rigidly about its center", (loops) => {
    expect(spiroPoint).toBeTypeOf("function");
    for (const spin of [0.3, 1.1, 2.6]) {
      for (let i = 0; i < 24; i += 1) {
        const a = (i / 24) * Math.PI * 2;
        const turned = spiroPoint!(a, loops, spin);
        const expected = rotate(spiroPoint!(a, loops, 0), spin);
        expect(turned.x).toBeCloseTo(expected.x, 9);
        expect(turned.y).toBeCloseTo(expected.y, 9);
      }
    }
  });

  it("is what paintSpiro draws", () => {
    const src = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/ui/motion.ts"),
      "utf8",
    );
    const start = src.indexOf("function paintSpiro(");
    expect(start).toBeGreaterThan(-1);
    const body = src.slice(start, src.indexOf("\nfunction ", start + 10));
    expect(body).toMatch(/spiroPoint\(/);
  });
});
