import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, buildProblem } from "./format";

function entry(rng: Rng, lo = -5, hi = 5): number {
  return rng.int(lo, hi);
}

function showMatrix(rows: readonly (readonly number[])[]): string {
  return rows.map((row) => `| ${row.map((value) => String(value).padStart(3)).join(" ")} |`).join("\n");
}

function determinant(rng: Rng): Problem {
  const a = entry(rng);
  const b = entry(rng);
  const c = entry(rng);
  const d = entry(rng);
  const matrix = [
    [a, b],
    [c, d],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the determinant of\n${showMatrix(matrix)}`,
    answer: a * d - b * c,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    visual: { kind: "matrix", matrix, caption: "2×2 matrix" },
  });
}

function dot(rng: Rng): Problem {
  const width = rng.pick([2, 3]);
  const left = Array.from({ length: width }, () => entry(rng, -6, 6));
  const right = Array.from({ length: width }, () => entry(rng, -6, 6));
  const product = left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0);
  const visual =
    width === 2
      ? {
          kind: "vectors" as const,
          vectors: [
            { x: left[0] ?? 0, y: left[1] ?? 0, label: "u" },
            { x: right[0] ?? 0, y: right[1] ?? 0, label: "v" },
          ],
          caption: "dot product",
        }
      : { kind: "card" as const, lines: [`<${left.join(", ")}>`, `<${right.join(", ")}>`], caption: "dot product" };
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the dot product of <${left.join(", ")}> and <${right.join(", ")}>?`,
    answer: product,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [...left, ...right],
    visual,
  });
}

function matrixVector(rng: Rng): Problem {
  const a = entry(rng);
  const b = entry(rng);
  const c = entry(rng);
  const d = entry(rng);
  const x = entry(rng, -4, 4);
  const y = entry(rng, -4, 4);
  const matrix = [
    [a, b],
    [c, d],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Multiply the matrix\n${showMatrix(matrix)}\nby the vector <${x}, ${y}>.`,
    answer: [a * x + b * y, c * x + d * y],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [a, b, c, d, x, y],
    visual: { kind: "matrix", matrix, vector: [x, y], caption: "matrix times vector" },
  });
}

function addVectors(rng: Rng): Problem {
  const ax = entry(rng);
  const ay = entry(rng);
  const bx = entry(rng);
  const by = entry(rng);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Add the vectors <${ax}, ${ay}> and <${bx}, ${by}>.`,
    answer: [ax + bx, ay + by],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [ax, ay, bx, by],
    visual: {
      kind: "vectors",
      vectors: [
        { x: ax, y: ay, label: "a" },
        { x: bx, y: by, label: "b" },
        { x: ax + bx, y: ay + by, label: "a+b" },
      ],
      caption: "vector sum",
    },
  });
}

export function makeLinearAlgebra(rng: Rng): Problem {
  return rng.pick([determinant, dot, matrixVector, addVectors])(rng);
}
