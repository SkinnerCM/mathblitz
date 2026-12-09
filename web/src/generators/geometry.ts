import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_PI, buildProblem } from "./format";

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

export function makeGeometry(rng: Rng): Problem {
  return rng.pick([rectangle, triangleArea, pythagoras, thirdAngle, circle])(rng);
}
