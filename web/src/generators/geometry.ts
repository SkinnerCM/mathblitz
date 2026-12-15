import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_PI, buildProblem } from "./format";
import { bandFor, card } from "./support";

const TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [6, 8, 10],
  [7, 24, 25],
  [8, 15, 17],
  [9, 12, 15],
  [9, 40, 41],
  [20, 21, 29],
  [12, 16, 20],
  [12, 35, 37],
  [15, 20, 25],
  [15, 36, 39],
  [18, 24, 30],
  [21, 28, 35],
];

function rectangle(rng: Rng): Problem {
  const length = rng.int(2, 30);
  const width = rng.int(2, 24);
  const area = rng.int(0, 1) === 0;
  return buildProblem({
    tierId: "geometry",
    prompt: area
      ? `A rectangle is ${length} by ${width}. What is its area?`
      : `A rectangle is ${length} by ${width}. What is its perimeter?`,
    answer: area ? length * width : 2 * (length + width),
    tolerance: 0,
    formatHint: HINT_INT,
    given: [length, width],
    tex: area ? "A = ?" : "P = ?",
    visual: {
      kind: "shape",
      shape: "rectangle",
      labels: { length: String(length), width: String(width) },
      caption: area ? "area" : "perimeter",
    },
  });
}

function triangleArea(rng: Rng): Problem {
  let base = rng.int(2, 24);
  let height = rng.int(2, 20);
  if ((base * height) % 2 !== 0) height += 1;
  return buildProblem({
    tierId: "geometry",
    prompt: `A triangle has base ${base} and height ${height}. What is its area?`,
    answer: (base * height) / 2,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [base, height],
    tex: "A = ?",
    visual: {
      kind: "shape",
      shape: "triangle",
      labels: { base: String(base), height: String(height) },
      caption: "triangle area",
    },
  });
}

function pythagoras(rng: Rng): Problem {
  const [a, b, c] = rng.pick(TRIPLES);
  const mode = rng.int(0, 2);
  const prompt =
    mode === 0
      ? `A right triangle has legs ${a} and ${b}. How long is the hypotenuse?`
      : mode === 1
        ? `A right triangle has a leg ${a} and hypotenuse ${c}. How long is the other leg?`
        : `A right triangle has a leg ${b} and hypotenuse ${c}. How long is the other leg?`;
  const answer = mode === 0 ? c : mode === 1 ? b : a;
  return buildProblem({
    tierId: "geometry",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c],
    tex: mode === 0 ? "c = ?" : mode === 1 ? "b = ?" : "a = ?",
    visual: {
      kind: "shape",
      shape: "right-triangle",
      labels: {
        a: mode === 2 ? "?" : String(a),
        b: mode === 1 ? "?" : String(b),
        c: mode === 0 ? "?" : String(c),
      },
      // Store only the sides the prompt already names. The missing leg is rebuilt
      // from those two lengths when the figure is drawn.
      measures: mode === 0 ? { a, b } : mode === 1 ? { a, c } : { b, c },
      caption: "right triangle",
    },
  });
}

function thirdAngle(rng: Rng): Problem {
  const first = rng.int(25, 80);
  const second = rng.int(25, Math.min(80, 155 - first));
  const third = 180 - first - second;
  return buildProblem({
    tierId: "geometry",
    prompt: `A triangle has angles ${first}° and ${second}°. What is the third angle, in degrees?`,
    answer: third,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [first, second],
    tex: "?",
    visual: {
      kind: "shape",
      shape: "triangle",
      labels: { base: `${first}°`, height: `${second}°` },
      caption: "angle sum",
    },
  });
}

/** Most circles keep an integer radius so the answer is typed as `n pi`. Sometimes π cancels and the answer is an integer. */
function circle(rng: Rng): Problem {
  const area = rng.int(0, 1) === 0;
  const cancel = rng.int(0, 2) === 0;
  if (cancel) {
    const k = rng.int(2, 12);
    const radius = area ? `${k}/√π` : `${k}/π`;
    return buildProblem({
      tierId: "geometry",
      prompt: area
        ? `A circle has radius ${radius}. What is its area?`
        : `A circle has radius ${radius}. What is its circumference?`,
      answer: area ? k * k : 2 * k,
      tolerance: 0,
      formatHint: HINT_INT,
      given: [k],
      tex: area ? "A = ?" : "C = ?",
      visual: {
        kind: "shape",
        shape: "circle",
        labels: { radius },
        caption: area ? "area" : "circumference",
      },
    });
  }
  const radius = rng.int(1, 20);
  const coefficient = area ? radius * radius : 2 * radius;
  return buildProblem({
    tierId: "geometry",
    prompt: area
      ? `A circle has radius ${radius}. What is its area?`
      : `A circle has radius ${radius}. What is its circumference?`,
    answer: coefficient * Math.PI,
    tolerance: 0,
    formatHint: HINT_PI,
    given: [radius],
    tex: area ? "A = ?" : "C = ?",
    visual: {
      kind: "shape",
      shape: "circle",
      labels: { radius: String(radius) },
      caption: area ? "area" : "circumference",
    },
  });
}

/** 0 vertical, 1 corresponding, 2 alternate interior, 3 consecutive interior, 4 vertical then consecutive. */
function parallelAngle(rng: Rng, code: 0 | 1 | 2 | 3 | 4, obtuse = false): Problem {
  const given = obtuse ? rng.int(100, 150) : rng.int(20, 80);
  const equal = code === 0 || code === 1 || code === 2;
  const answer = equal ? given : 180 - given;
  const asked =
    code === 0
      ? "a vertical angle to it"
      : code === 1
        ? "a corresponding angle"
        : code === 2
          ? "an alternate interior angle"
          : code === 3
            ? "a consecutive interior angle"
            : "angle 3";
  const prompt =
    code === 4
      ? `Two parallel lines are cut by a transversal. Angle 1 measures ${given}°. Angle 2 is vertical to angle 1, and angle 3 is consecutive interior to angle 2. What is angle 3, in degrees?`
      : `Two parallel lines are cut by a transversal. One angle measures ${given}°. What is the measure, in degrees, of ${asked}?`;
  return buildProblem({
    tierId: "geometry",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [given, code],
    tex: `${given}^{\\circ} \\rightarrow ?`,
    visual: card("parallel lines", [`${given}°`]),
  });
}

export function makeGeometry(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") {
    return rng.pick([
      rectangle,
      triangleArea,
      pythagoras,
      circle,
      (draw: Rng) => parallelAngle(draw, draw.int(0, 1) === 0 ? 0 : 1),
    ])(rng);
  }
  if (band === "mid") {
    return rng.pick([
      circle,
      thirdAngle,
      pythagoras,
      (draw: Rng) => parallelAngle(draw, 2),
      (draw: Rng) => parallelAngle(draw, 3),
    ])(rng);
  }
  return rng.pick([
    circle,
    pythagoras,
    (draw: Rng) => parallelAngle(draw, 3, true),
    (draw: Rng) => parallelAngle(draw, 4, draw.int(0, 1) === 0),
  ])(rng);
}
