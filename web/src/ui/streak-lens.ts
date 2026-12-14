import { cosmosUnit } from "./streak-cosmos";

export interface LensLook {
  on: boolean;
  /** 0..1. How strongly the mass bends the field. */
  lens: number;
  generation: number;
  hue: number;
  streak: number;
}

/** 1 is wide open. Each 160 answers it closes, then blows back out. */
export function lensBreath(streak: number): number {
  const start = 175;
  const span = 160;
  if (streak < start) return 1;
  const phase = ((streak - start) % span) / span;
  const open = 0.5 + 0.5 * Math.cos(phase * Math.PI * 2);
  return 0.26 + 0.74 * open;
}

/** Radians per second at the outer edge. Higher streaks spin faster, and a tight ring spins faster than a wide one. */
export function lensSpin(streak: number, breath: number): number {
  const climb = Math.min(2.6, Math.max(0, (streak - 175) / 240));
  const tight = (1 - breath) * 0.7;
  return 0.28 + climb + tight;
}

interface Star {
  ang: number;
  /** Source offset, in Einstein radii. */
  beta: number;
  gain: number;
}

/** Point-mass images, in Einstein radii. The major image is outside the ring. */
export function lensImages(beta: number): { major: number; minor: number } {
  const source = Math.max(0, beta);
  const root = Math.sqrt(source * source + 4);
  return {
    major: 0.5 * (source + root),
    minor: 0.5 * Math.abs(source - root),
  };
}

/** Half-angle of the tangential smear. Far stars stay points. */
export function lensArcHalf(imageRadius: number): number {
  const m = Math.abs(imageRadius);
  const gap = m * m - 1;
  if (Math.abs(gap) < 0.04) return 0.42;
  const extra = Math.max(0, Math.abs((m * m) / gap) - 1);
  return Math.min(0.7, extra * 0.12);
}

/** Inside the Einstein ring a star is a still point. The rim and the outside streak. */
export function lensStreaks(imageOverEinstein: number): boolean {
  return imageOverEinstein >= 0.88;
}

function smooth01(n: number, from: number, to: number): number {
  if (to <= from) return n >= to ? 1 : 0;
  const u = Math.max(0, Math.min(1, (n - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

/**
 * Strength of the sheared arcs that replace the rigid ellipses from 100 up.
 * Later generations drop them. The lens field is the warp then.
 */
export function lensArcPresence(streak: number, generation: number): number {
  if (generation > 0 || streak < 100) return 0;
  const plasma = smooth01(streak, 100, 150);
  const expand = smooth01(streak, 150, 175) * (1 - smooth01(streak, 175, 202));
  return Math.max(0, Math.min(1, plasma * 0.35 + expand * 0.65));
}

interface Wisp {
  phase: number;
  speed: number;
  rx: number;
  ry: number;
  tilt: number;
  lag: number;
  shear: number;
  weight: number;
}

/** Separate orbits, so the outer ones slip behind the inner ones. */
const WISPS: readonly Wisp[] = [
  { phase: 0.35, speed: 1.05, rx: 0.92, ry: 0.6, tilt: 0.35, lag: 0.95, shear: 0.22, weight: 1 },
  { phase: 2.15, speed: 0.72, rx: 1.18, ry: 0.78, tilt: -0.55, lag: 1.25, shear: 0.32, weight: 0.82 },
  { phase: 3.7, speed: -0.64, rx: 1.42, ry: 0.9, tilt: 1.15, lag: 1.55, shear: 0.4, weight: 0.62 },
  { phase: 5.05, speed: 1.28, rx: 0.74, ry: 0.48, tilt: 2.05, lag: 0.7, shear: 0.16, weight: 0.9 },
  { phase: 1.25, speed: -0.88, rx: 1.05, ry: 0.66, tilt: -1.35, lag: 1.05, shear: 0.26, weight: 0.74 },
  { phase: 4.4, speed: 0.54, rx: 1.62, ry: 1.02, tilt: 0.1, lag: 1.85, shear: 0.46, weight: 0.48 },
];

function drawShearWisps(
  ctx: CanvasRenderingContext2D,
  origin: { x: number; y: number },
  span: number,
  time: number,
  streak: number,
  presence: number,
  rgb: readonly [number, number, number],
): void {
  const breath = lensBreath(streak);
  const omega = lensSpin(streak, breath) * 0.7;
  const unit = span * (0.46 + 0.06 * breath);
  const [r, g, b] = rgb;
  const width = ctx.canvas.clientWidth;
  const height = ctx.canvas.clientHeight;
  const puff = (
    x: number,
    y: number,
    tangent: number,
    radius: number,
    alpha: number,
    stretch: number,
    thick: number,
  ): void => {
    const edge = Math.min(x, y, width - x, height - y);
    const fade = Math.min(1, Math.max(0, edge / 42));
    const a = alpha * fade;
    if (a < 0.004 || radius < 0.5 || edge < 4) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tangent);
    ctx.scale(stretch, Math.max(0.2, thick));
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${a})`);
    gradient.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, ${(a * 0.5).toFixed(4)})`);
    gradient.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, ${(a * 0.12).toFixed(4)})`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  for (const wisp of WISPS) {
    const dir = Math.sign(wisp.speed) || 1;
    const steps = 12;
    for (let step = 0; step <= steps; step += 1) {
      const u = step / steps;
      const along = Math.pow(u, 0.8);
      const wave = 0.5 + 0.5 * Math.sin(u * 8.2 + wisp.phase * 3.4);
      if (wave < 0.38) continue;
      const knot = (wave - 0.38) / 0.62;
      const wander = Math.sin(u * 6.4 + wisp.phase) * 0.1 + Math.sin(u * 15 + wisp.phase * 2.2) * 0.045;
      const head = wisp.phase + time * wisp.speed * omega;
      const ang = head - dir * wisp.lag * along * along + wander * 0.7;
      const radial = (1 + wisp.shear * along) * (1 + wander);
      const body = Math.pow(1 - u, 0.9) * (0.35 + 0.65 * knot);
      const alpha = presence * wisp.weight * 0.2 * body;
      const radius = unit * (0.09 + 0.13 * along) * (0.75 + 0.4 * knot);
      const place = (angle: number, radScale: number): { x: number; y: number; tangent: number } => {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const rx = wisp.rx * radScale * unit;
        const ry = wisp.ry * radScale * unit;
        const ct = Math.cos(wisp.tilt);
        const st = Math.sin(wisp.tilt);
        const x = origin.x + ct * c * rx - st * s * ry;
        const y = origin.y + st * c * rx + ct * s * ry;
        const dx = ct * -s * rx - st * c * ry;
        const dy = st * -s * rx + ct * c * ry;
        return { x, y, tangent: Math.atan2(dy, dx) };
      };
      const main = place(ang, radial);
      puff(main.x, main.y, main.tangent, radius, alpha, 1.05 + 0.7 * knot, 0.62);
      const slipped = place(ang - dir * (0.22 + 0.85 * along), radial * (1.1 + 0.22 * along));
      puff(slipped.x, slipped.y, slipped.tangent, radius * 1.15, alpha * 0.55, 1.9 + 1.4 * along, 0.28);
    }
  }
}

const FIELD: readonly Star[] = Array.from({ length: 42 }, (_, index) => ({
  ang: cosmosUnit(1, index + 11) * Math.PI * 2,
  beta: 0.08 + cosmosUnit(1, index + 80) * 2.7,
  gain: 0.22 + cosmosUnit(1, index + 140) * 0.4,
}));

function earnedStars(generation: number): Star[] {
  const count = Math.max(0, Math.min(8, Math.floor(generation)));
  return Array.from({ length: count }, (_, index) => ({
    ang: (index / 8) * Math.PI * 2 + 0.35,
    beta: 0.06 + cosmosUnit(index + 2, 4) * 0.55,
    gain: 1,
  }));
}

/**
 * Background stars bent by a point mass on the number.
 * Points stay sharp. Only the ones near the Einstein radius stretch into arcs.
 */
export function bindStreakLens(canvas: HTMLCanvasElement): { sync: (look: LensLook) => void } {
  const ctx = canvas.getContext("2d");
  const countEl = document.getElementById("streak-count");
  if (!ctx) return { sync: () => {} };

  const place = (): { x: number; y: number } | null => {
    if (!countEl || countEl.offsetWidth < 2 || canvas.clientWidth < 8) return null;
    // The suck transform moves this canvas. Repainting the origin would snap the field back to the corner.
    if (canvas.style.transform) return { x: canvas.clientWidth * 0.5, y: canvas.clientHeight * 0.5 };
    const cx = countEl.offsetLeft + countEl.offsetWidth * 0.5;
    const cy = countEl.offsetTop + countEl.offsetHeight * 0.42;
    const left = cx - canvas.clientWidth * 0.5;
    const top = cy - canvas.clientHeight * 0.5;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.transformOrigin = `${-left}px ${-top}px`;
    return { x: canvas.clientWidth * 0.5, y: canvas.clientHeight * 0.5 };
  };

  const drawPoint = (
    origin: { x: number; y: number },
    radius: number,
    ang: number,
    alpha: number,
    dpr: number,
  ): void => {
    const x = origin.x + Math.cos(ang) * radius;
    const y = origin.y + Math.sin(ang) * radius;
    const core = 1.7 * dpr;
    const arm = 1.85 * dpr;
    const thin = 0.55 * dpr;
    ctx.globalAlpha = alpha;
    ctx.fillRect(x - core * 0.5, y - core * 0.5, core, core);
    ctx.globalAlpha = alpha * 0.62;
    ctx.fillRect(x - arm, y - thin * 0.5, arm * 2, thin);
    ctx.fillRect(x - thin * 0.5, y - arm * 0.7, thin, arm * 1.4);
  };

  const drawStar = (
    origin: { x: number; y: number },
    radius: number,
    ang: number,
    half: number,
    alpha: number,
    dpr: number,
    turn: number,
  ): void => {
    const back = half + 0.28;
    const front = Math.max(0.04, half * 0.35);
    const span = Math.max(8, radius * (back + front));
    const steps = Math.max(4, Math.round(span / 2.2));
    for (let step = 0; step <= steps; step += 1) {
      const u = step / steps;
      const grow = Math.pow(u, 1.2);
      const a = ang + turn * (-back + u * (back + front));
      const dot = 1.55 * dpr * (0.18 + 0.82 * grow);
      const x = origin.x + Math.cos(a) * radius;
      const y = origin.y + Math.sin(a) * radius;
      ctx.globalAlpha = alpha * (0.08 + 0.92 * grow);
      ctx.fillRect(x - dot * 0.5, y - dot * 0.5, dot, dot);
    }
  };

  /** Radians of orbit. Still near the number, a slow swirl out at the ring and beyond. */
  const edgeSwirl = (radius: number, einstein: number, time: number, streak: number): number => {
    const place = radius / Math.max(1, einstein);
    const edge = Math.max(0, Math.min(1, (place - 0.72) / 0.5));
    const breath = lensBreath(streak);
    return time * lensSpin(streak, breath) * edge;
  };

  const paint = (look: LensLook, time: number): void => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    const origin = place();
    const presence = lensArcPresence(look.streak, look.generation);
    const showLens = look.lens >= 0.08;
    if (!origin || !countEl || !look.on || (!showLens && presence < 0.02)) {
      canvas.style.opacity = "0";
      return;
    }
    canvas.style.opacity = "1";
    const fxScale = Number(getComputedStyle(canvas).getPropertyValue("--streak-fx-scale"));
    const scale = Number.isFinite(fxScale) && fxScale > 0 ? fxScale : 1;
    const span = Math.hypot(countEl.offsetWidth, countEl.offsetHeight) * scale;
    const breath = lensBreath(look.streak);
    const einstein = span * (0.2 + 0.64 * breath) * (0.72 + look.lens * 0.38);
    ctx.globalAlpha = 1;

    if (presence >= 0.02) {
      const raw = getComputedStyle(canvas).getPropertyValue("--streak-rgb").trim();
      const parts = raw.split(/[\s,]+/).map((part) => Number(part));
      const rgb: readonly [number, number, number] =
        parts.length >= 3 && parts.slice(0, 3).every((part) => Number.isFinite(part))
          ? [parts[0], parts[1], parts[2]]
          : [204, 228, 255];
      drawShearWisps(ctx, origin, span, time, look.streak, presence, rgb);
    }

    if (!showLens) {
      ctx.globalAlpha = 1;
      return;
    }

    ctx.fillStyle = `hsl(${look.hue} 18% 94%)`;

    const ring = ctx.createRadialGradient(origin.x, origin.y, einstein * 0.72, origin.x, origin.y, einstein * 1.34);
    ring.addColorStop(0, "rgba(231, 247, 255, 0)");
    ring.addColorStop(0.42, `rgba(231, 247, 255, ${0.035 * look.lens})`);
    ring.addColorStop(0.7, `rgba(231, 247, 255, ${0.012 * look.lens})`);
    ring.addColorStop(1, "rgba(231, 247, 255, 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, einstein * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `hsl(${look.hue} 18% 94%)`;

    const stars = look.generation > 0 ? FIELD.concat(earnedStars(look.generation)) : FIELD;
    for (const star of stars) {
      const { major, minor } = lensImages(star.beta);
      const majorR = major * einstein;
      const minorR = minor * einstein;
      const majorHalf = lensArcHalf(major);
      const minorHalf = lensArcHalf(minor);
      const alpha = star.gain * (0.35 + look.lens * 0.65);
      const majorPlace = majorR / Math.max(1, einstein);
      const minorPlace = minorR / Math.max(1, einstein);
      if (!lensStreaks(majorPlace)) {
        drawPoint(origin, majorR, star.ang, alpha, dpr);
      } else {
        const majorTurn = edgeSwirl(majorR, einstein, time, look.streak);
        drawStar(origin, majorR, star.ang + majorTurn, majorHalf, alpha, dpr, 1);
      }
      if (!lensStreaks(minorPlace)) {
        drawPoint(origin, minorR, star.ang + Math.PI, alpha * 0.45, dpr);
      } else {
        const minorTurn = edgeSwirl(minorR, einstein, time, look.streak);
        drawStar(origin, minorR, star.ang + Math.PI - minorTurn, minorHalf, alpha * 0.4, dpr, -1);
      }
    }
    ctx.globalAlpha = 1;
  };

  let current: LensLook = { on: false, lens: 0, generation: 0, hue: 0, streak: 0 };
  let frame = 0;
  let last = 0;
  let time = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const tick = (now: number): void => {
    frame = 0;
    const dt = Math.max(0, Math.min(0.05, (now - (last || now)) / 1000));
    last = now;
    if (!reduced.matches) time += dt;
    paint(current, time);
    const moving =
      current.on &&
      !reduced.matches &&
      (current.lens >= 0.08 || lensArcPresence(current.streak, current.generation) >= 0.02);
    if (moving) frame = requestAnimationFrame(tick);
  };

  return {
    sync(look: LensLook): void {
      current = look;
      const moving = look.on && (look.lens >= 0.08 || lensArcPresence(look.streak, look.generation) >= 0.02);
      if (!moving || reduced.matches) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        paint(look, time);
        return;
      }
      if (!frame) frame = requestAnimationFrame(tick);
    },
  };
}
