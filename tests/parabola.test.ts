import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { curveWithoutAnswers, sample } from "../web/src/generators/format";
import { parabolaArc, parabolaBounds, smoothParabola } from "../web/src/ui/motion";

const motion = readFileSync(fileURLToPath(new URL("../web/src/ui/motion.ts", import.meta.url)), "utf8");

describe("algebra 2 parabola frame", () => {
  it("does not print a vertex label", () => {
    expect(motion).not.toMatch(/tag\(\s*ctx,\s*"vertex"/);
  });

  it("frames x² + 5x − 14 on the roots instead of the tall arms", () => {
    const points = sample((x) => x * x + 5 * x - 14, -10, 10);
    const box = parabolaBounds(points);
    const rootGap = 9;
    const viewW = box.maxX - box.minX;
    expect(rootGap / viewW).toBeGreaterThan(0.45);
    expect(box.minX).toBeLessThan(-7);
    expect(box.maxX).toBeGreaterThan(2);
    expect(box.minY).toBeLessThan(-20);
    expect(box.maxY).toBeGreaterThan(0);
    expect(box.maxY).toBeLessThan(20);
  });

  it("draws x² − x as a smooth curve when the root samples are missing", () => {
    const prompt = "Solve x² - x = 0. Give both roots, smaller first.";
    const rough = curveWithoutAnswers(sample((x) => x * x - x, -10, 10), prompt, [0, 1]);
    const smooth = smoothParabola(rough);
    expect(smooth).not.toBeNull();
    expect(smooth!.length).toBeGreaterThan(160);
    const step = smooth![1].x - smooth![0].x;
    expect(step).toBeLessThan(0.04);
    for (const point of smooth!) {
      expect(point.y).toBeCloseTo(point.x * point.x - point.x, 4);
    }
    const box = parabolaBounds(rough);
    expect(box.minX).toBeLessThan(0);
    expect(box.maxX).toBeGreaterThan(1);
  });

  it("strokes the parabola as a curve, not a polyline", () => {
    expect(motion).toMatch(/quadraticCurveTo/);
    const [start, control, end] = parabolaArc(1, 5, -14, -11, 6);
    for (const t of [0.25, 0.5, 0.75]) {
      const u = 1 - t;
      const x = u * u * start.x + 2 * u * t * control.x + t * t * end.x;
      const y = u * u * start.y + 2 * u * t * control.y + t * t * end.y;
      expect(y).toBeCloseTo(x * x + 5 * x - 14, 6);
    }
  });
});
