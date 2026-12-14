import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  makeSuckClock,
  screenRingPoint,
  suckFrame,
  suckFront,
  suckPoint,
  suckRadius,
} from "../web/src/ui/singularity";

// The operator's suck: nothing flattens and nothing shrinks as one picture.
// Inside-out: the innermost ring is pulled in first while every ring outside
// it stays exactly where it is; the material in between stretches. The whole
// screen goes into one point at the viewport center.

const N = 400;
const ts = Array.from({ length: N + 1 }, (_, i) => i / N);
const clock = makeSuckClock(1280, 800);
const c = { x: clock.centerX, y: clock.centerY };
const dist = (p: { x: number; y: number }) => Math.hypot(p.x - c.x, p.y - c.y);

describe("suck pose (no CSS scale, no filter, no fade on the picture)", () => {
  it("is the identity for every t, so nothing ever flattens or shrinks the layer", () => {
    for (const t of ts) {
      expect(suckFrame(t)).toEqual({ scale: 1, rotateDeg: 0, pinch: 0, opacity: 1, blurPx: 0 });
    }
  });
});

// screenRingPoint is the map every ambient painter draws through.
describe("live ring map (screenRingPoint)", () => {
  const W = 1280;
  const H = 800;
  const cc = { x: W / 2, y: H / 2 };
  const d = (p: { x: number; y: number }) => Math.hypot(p.x - cc.x, p.y - cc.y);
  const samples = [
    { x: 700, y: 400 },
    { x: 1040, y: 400 },
    { x: 640, y: -300 },
    { x: 100, y: -200 },
    { x: 2000, y: 1300 },
  ];

  it("leaves every ring sample unchanged at t=0", () => {
    for (const p of samples) expect(screenRingPoint(0, p, W, H)).toEqual(p);
  });

  it("puts every sample, including off-screen ones, on the viewport center at t=1", () => {
    for (const p of samples) expect(d(screenRingPoint(1, p, W, H))).toBeLessThan(1e-6);
  });

  it("only ever pulls samples inward (no rebound)", () => {
    for (const p of samples) {
      let prev = d(p);
      for (const t of ts.slice(1)) {
        const r = d(screenRingPoint(t, p, W, H));
        expect(r).toBeLessThanOrEqual(prev + 1e-9);
        prev = r;
      }
    }
  });

  // KEEP THE SWIRL. The operator approved this motion (64962 "I like the latest
  // sort of way this suck is happening"; 65476 "you got the suck right"). No
  // operator message since has rejected it. Codex ruled keep-the-swirl (65937,
  // 66019, 66124, 66447). Owned by the tests role; change only on an explicit
  // operator decision.
  it("is the approved swirl: outer samples start moving at once, and twist mid-suck", () => {
    const outer = { x: cc.x + 360, y: cc.y };
    const early = screenRingPoint(0.1, outer, W, H);
    expect(d(early), "outer ring is already moving at t=0.1").toBeLessThan(360 - 1);
    const mid = screenRingPoint(0.5, outer, W, H);
    const angle = Math.atan2(mid.y - cc.y, mid.x - cc.x);
    expect(Math.abs(angle), "mid-suck twist").toBeGreaterThan(0.05);
  });

  it("moves no on-screen sample by a visible jump between 10 ms frames", () => {
    for (const p of samples.slice(0, 2)) {
      for (let i = 1; i < ts.length; i += 1) {
        const a = screenRingPoint(ts[i - 1], p, W, H);
        const b = screenRingPoint(ts[i], p, W, H);
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${p.x},${p.y} t=${ts[i]}`).toBeLessThanOrEqual(0.2 * d(p) + 1e-9);
      }
    }
  });
});

describe("suck front (one shared clock)", () => {
  it("centers on the viewport and sizes the sweep from the screen", () => {
    expect(c).toEqual({ x: 640, y: 400 });
    expect(clock.screenReach).toBe(400);
    expect(clock.reachR).toBeGreaterThanOrEqual(2.5 * clock.screenReach);
    expect(clock.reachR).toBeGreaterThanOrEqual(Math.hypot(640, 400));
  });

  it("starts at 0, crosses the visible screen by t=0.85, and ends past the farthest point", () => {
    expect(suckFront(0, clock)).toBe(0);
    expect(suckFront(0.85, clock)).toBeCloseTo(clock.screenReach, 9);
    expect(suckFront(1, clock)).toBeCloseTo(clock.reachR + clock.window, 9);
  });

  it("uses one piecewise clock: window 0.22, screen edge at 0.85, 2x reach still then centered", () => {
    expect(clock.window).toBeCloseTo(0.22 * clock.screenReach, 9);
    expect(clock.reachR).toBeCloseTo(Math.max(2.5 * clock.screenReach, Math.hypot(640, 400)), 9);
    expect(suckFront(0.5, clock)).toBeCloseTo((clock.screenReach * 0.5) / 0.85, 9);
    expect(suckFront(0.5, clock)).toBeLessThan(clock.screenReach);
    const twice = 2 * clock.screenReach;
    expect(twice).toBeLessThan(clock.reachR);
    expect(suckRadius(0, twice, clock)).toBe(twice);
    expect(suckRadius(0.5, twice, clock)).toBe(twice);
    expect(suckRadius(1, twice, clock)).toBe(0);
  });

  it("moves forward without jumps (continuous at the 0.85 knee too)", () => {
    for (let i = 1; i < ts.length; i += 1) {
      const a = suckFront(ts[i - 1], clock);
      const b = suckFront(ts[i], clock);
      expect(b).toBeGreaterThanOrEqual(a);
      // 10 ms steps: never more than 2% of the full sweep at once.
      expect(b - a).toBeLessThanOrEqual(0.02 * (clock.reachR + clock.window));
    }
    expect(suckFront(0.85 + 1e-9, clock) - suckFront(0.85, clock)).toBeLessThan(1e-3);
  });
});

describe("suck point (inside-out collapse toward the center)", () => {
  // Includes the off-screen ring tops the operator saw cropped.
  const pts = [
    { x: 700, y: 400 },
    { x: 1040, y: 400 },
    { x: 640, y: -300 },
    { x: 100, y: -200 },
    { x: 640 + 2 * 400, y: 400 },
  ];

  it("leaves every point unchanged at t=0 and never moves the center", () => {
    for (const p of pts) expect(suckPoint(0, p.x, p.y, clock)).toEqual(p);
    for (const t of ts) expect(suckPoint(t, c.x, c.y, clock)).toEqual(c);
  });

  it("puts every point, including off-screen ones at 2x reach, on the exact center at t=1", () => {
    for (const p of pts) expect(dist(suckPoint(1, p.x, p.y, clock))).toBeLessThan(1e-6);
  });

  it("keeps an outer point exactly still until the front reaches it", () => {
    const r = 600;
    for (const t of ts) {
      if (suckFront(t, clock) <= r) expect(suckRadius(t, r, clock)).toBe(r);
    }
  });

  it("meets both ends of the ease window with no radius jump", () => {
    const r = 360;
    let entered = false;
    let finished = false;
    for (const t of ts) {
      const front = suckFront(t, clock);
      const radius = suckRadius(t, r, clock);
      if (front <= r) expect(radius, `still at t=${t}`).toBe(r);
      if (front >= r + clock.window) expect(radius, `centered at t=${t}`).toBe(0);
      if (front > r && front < r + clock.window) {
        expect(radius).toBeGreaterThan(0);
        expect(radius).toBeLessThan(r);
      }
      entered = entered || front > r;
      finished = finished || front >= r + clock.window;
    }
    expect(entered, "the front reaches this radius").toBe(true);
    expect(finished, "the front clears this radius by a full window").toBe(true);
  });

  it("pulls the inner ring in fully while an outer ring has not moved, stretching what lies between", () => {
    const inner = 100;
    const outer = 500;
    const between = 300;
    // Pick a moment where the front is past inner + window but short of outer.
    const t = ts.find((u) => {
      const f = suckFront(u, clock);
      return f > inner + clock.window && f < outer;
    });
    expect(t, "no moment separates the two rings").toBeDefined();
    expect(suckRadius(t!, inner, clock)).toBe(0);
    expect(suckRadius(t!, outer, clock)).toBe(outer);
    const mid = suckRadius(t!, between, clock);
    expect(mid).toBeGreaterThanOrEqual(0);
    expect(mid).toBeLessThanOrEqual(between);
    // The gap from the (finished) inner ring to the waiting outer ring has grown: a stretch.
    expect(outer - suckRadius(t!, inner, clock)).toBeGreaterThan(outer - inner);
  });

  it("never lets rings cross and never moves a point outward", () => {
    const radii = [0, 50, 120, 300, 399, 400, 650, 900, 1200];
    for (let i = 1; i < ts.length; i += 1) {
      const now = radii.map((r) => suckRadius(ts[i], r, clock));
      const before = radii.map((r) => suckRadius(ts[i - 1], r, clock));
      for (let k = 1; k < radii.length; k += 1) expect(now[k]).toBeGreaterThanOrEqual(now[k - 1] - 1e-9);
      for (let k = 0; k < radii.length; k += 1) expect(now[k]).toBeLessThanOrEqual(before[k] + 1e-9);
    }
  });

  it("keeps each point on its own ray (no twist, no squash)", () => {
    for (const p of pts) {
      const a0 = Math.atan2(p.y - c.y, p.x - c.x);
      for (const t of [0.2, 0.5, 0.8, 0.95]) {
        const q = suckPoint(t, p.x, p.y, clock);
        if (dist(q) < 1e-6) continue;
        expect(Math.atan2(q.y - c.y, q.x - c.x)).toBeCloseTo(a0, 9);
      }
    }
  });

  it("moves no point by a visible jump between 10 ms frames", () => {
    for (const p of pts) {
      for (let i = 1; i < ts.length; i += 1) {
        const a = suckPoint(ts[i - 1], p.x, p.y, clock);
        const b = suckPoint(ts[i], p.x, p.y, clock);
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${p.x},${p.y} at t=${ts[i]}`).toBeLessThanOrEqual(
          0.2 * dist(p) + 1e-9,
        );
      }
    }
  });
});

// Integration seams. The pure pose above cannot catch the real regression:
// the ambient ring canvas CSS-scaled as a cropped bitmap. These read the source,
// so they fail until both ring painters are redrawn through the suck.
const here = path.dirname(fileURLToPath(import.meta.url));
const src = (rel: string): string => readFileSync(path.resolve(here, "../web/src", rel), "utf8");
const fnBody = (code: string, name: string): string => {
  const at = code.search(new RegExp("function " + name + "\\s*\\("));
  expect(at, name).toBeGreaterThan(-1);
  const next = code.slice(at + 10).search(/\n(?:export )?(?:async )?function /);
  return next < 0 ? code.slice(at) : code.slice(at, at + 10 + next);
};

describe("suck reaches the ambient ring painters", () => {
  it("does not CSS-scale or filter canvas.ambient during the suck", () => {
    // A comment that merely mentions ambient is not enough. The child must be excluded,
    // and nothing may assign a transform or filter onto that canvas.
    const pages = fnBody(src("main.ts"), "pageSuckTargets");
    expect(pages).toMatch(/!\s*child\.classList\.contains\(\s*["']ambient["']\s*\)/);
    expect(pages).toMatch(/tagName\s*!==\s*["']CANVAS["']/);
    expect(pages).toMatch(/child !== streak/);
    const chrome = fnBody(src("main.ts"), "clearAmbientCanvasChrome");
    expect(chrome).toMatch(/canvas\.ambient/);
    expect(chrome).toMatch(/style\.transform\s*=\s*["']{2}/);
    expect(chrome).toMatch(/style\.filter\s*=\s*["']{2}/);
    expect(fnBody(src("main.ts"), "applySuck")).toMatch(/clearAmbientCanvasChrome\s*\(/);
    const css = src("style.css");
    for (const block of css.split("}")) {
      const [sel, body] = block.split("{");
      if (!sel || !body) continue;
      if (!/canvas\.ambient|\.ambient/.test(sel)) continue;
      expect(body, sel.trim()).not.toMatch(/(^|[^-\w])transform\s*:/);
      expect(body, sel.trim()).not.toMatch(/(^|[^-\w])filter\s*:/);
    }
  });

  it("motion exposes suck progress and applySuck drives it every frame", () => {
    const setter = src("ui/motion.ts").match(/export function (\w*[Ss]uck\w*)\s*\(/);
    expect(setter, "an exported suck-progress function in motion.ts").not.toBeNull();
    const name = setter![1];
    const main = src("main.ts");
    expect(main).toMatch(new RegExp("import \\{[^}]*\\b" + name + "\\b[^}]*\\} from \"\\./ui/motion\""));
    expect(fnBody(main, "applySuck")).toContain(name);
  });

  it("redraws both the left momentum rings and the right gyro rings through the suck", () => {
    const motion = src("ui/motion.ts");
    const left = fnBody(motion, "drawMomentumRings");
    expect(left).toMatch(/ambientSuck/);
    expect(left).toMatch(/screenRingPoint\(/);
    const right = fnBody(src("ui/gyro.ts"), "paintGyro");
    expect(right).toMatch(/frame\.suck/);
    expect(right).toMatch(/screenRingPoint\(/);
    // The idle loop stays paused for the tease card. Suck frames paint anyway.
    expect(fnBody(motion, "setAmbientSuckProgress")).toMatch(/paintSuckFrame\s*\(/);
    expect(motion).toMatch(/ambientPaused\) return/);
  });

  // The operator saw shapes left in place while the rest was sucked in. Every
  // ambient painter must move its own geometry (incl. off-screen samples).
  it.each(["paintKoch", "paintApollo", "paintTorus", "paintSpiro", "strokeMorph", "drawSolids", "drawPlatonic", "drawEmbers"])(
    "%s draws its geometry through the suck map",
    (name) => {
      expect(fnBody(src("ui/motion.ts"), name)).toMatch(/suck/i);
    },
  );

  it("draws motes and sparks through the suck map", () => {
    const ambient = fnBody(src("ui/motion.ts"), "paintAmbient");
    expect(ambient).toMatch(/suckMap\(mote\.x,\s*mote\.y\)/);
    expect(ambient).toMatch(/suckMap\(spark\.x,\s*spark\.y\)/);
    expect(ambient).toMatch(/suckMap\(spark\.x - spark\.vx \* spark\.tail/);
  });

  it("carries the streak disc into the center too, on the disc itself, and clears it afterwards", () => {
    // The disc must not be left at the top left while everything else falls in.
    // Its translate goes on .streak-disk (the rotateX element), never on #streak or its ancestors.
    const main = src("main.ts");
    expect(fnBody(main, "applySuck")).toMatch(/streak-disk/);
    expect(fnBody(main, "clearSuckStyles")).toMatch(/streak-disk/);
    // stopSuck must drop the disc translate. Leaving it set parks the disc off to the side.
    expect(fnBody(main, "stopSuck")).toMatch(/clearSuckStyles\s*\(/);
    expect(fnBody(main, "clearSuckStyles")).toMatch(/\.style\.translate\s*=\s*["']{2}/);
    expect(fnBody(main, "applySuck")).not.toMatch(/streak\.style\.(transform|filter|opacity)\s*=\s*[^"'`\s]/);
    const chrome = fnBody(main, "clearAmbientCanvasChrome");
    expect(chrome).toMatch(/style\.transform\s*=\s*["']{2}/);
    expect(chrome).toMatch(/style\.filter\s*=\s*["']{2}/);
    expect(chrome).toMatch(/style\.opacity\s*=\s*["']{2}/);
    expect(fnBody(main, "applySuck")).toMatch(/clearAmbientCanvasChrome\s*\(/);
  });

  it("does not warp the finished bitmap (that keeps the off-screen crop)", () => {
    for (const file of ["ui/motion.ts", "ui/gyro.ts", "main.ts"]) {
      expect(src(file), file).not.toMatch(/getImageData|putImageData|warpAmbientBitmap/);
    }
  });

  // Operator: pull the music note and the problem in "the same way" as the
  // sound button and score/best, "because it works".
  it("pins the music note with the same singularity HUD rule as #mute and .status", () => {
    const css = src("style.css");
    const group = css
      .split("}")
      .map((block) => block.split("{")[0])
      .find((sel) => /is-singularity[^,]*#mute/.test(sel) && /is-singularity[^,]*\.status/.test(sel));
    expect(group, "shared HUD pin selector").toBeTruthy();
    expect(group).toMatch(/is-singularity[^,]*#music-note/);
  });

  // Operator: the problem and the note "did not get sucked in. It needs to get
  // sucked in... only a little glimmer of light at the end." They must shrink
  // into the point, not slide across at full size.
  it("sucks the problem and composer as page targets, and shrinks targets rather than only translating them", () => {
    const pages = fnBody(src("main.ts"), "pageSuckTargets");
    expect(pages).toMatch(/app\.children/);
    // A real shrink: applySuck writes a non-empty scale (a scale() in the
    // transform, or a computed style.scale), not only a translate.
    const apply = fnBody(src("main.ts"), "applySuck");
    expect(apply).toMatch(/scale\(\s*\$\{|\.style\.scale\s*=\s*`|suckBoxFit\s*\(/);
  });
});
