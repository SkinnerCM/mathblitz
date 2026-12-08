import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, HINT_INTS, bmatrix, buildProblem, columnTex } from "./format";

function entry(rng: Rng, lo = -5, hi = 5): number {
  return rng.int(lo, hi);
}

function nonzeroPair(rng: Rng, lo = -5, hi = 5): [number, number] {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const x = entry(rng, lo, hi);
    const y = entry(rng, lo, hi);
    if (x !== 0 || y !== 0) return [x, y];
  }
  return [1, 0];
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
    tex: `\\det ${bmatrix(matrix)} = ?`,
    visual: { kind: "matrix", matrix, caption: "2×2 matrix" },
  });
}

function dot(rng: Rng): Problem {
  const width = rng.pick([2, 3]);
  const left = Array.from({ length: width }, () => entry(rng, -6, 6));
  const right = Array.from({ length: width }, () => entry(rng, -6, 6));
  const product = left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0);
  const visual = {
    kind: "vectors" as const,
    vectors: [left, right].map((vector, index) => ({
      x: vector[0] ?? 0,
      y: vector[1] ?? 0,
      ...(width === 3 ? { z: vector[2] ?? 0 } : {}),
      label: index === 0 ? "u" : "v",
    })),
    join: "·" as const,
    caption: "dot product",
  };
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `What is the dot product of <${left.join(", ")}> and <${right.join(", ")}>?`,
    answer: product,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [...left, ...right],
    tex: `${columnTex(left)} \\cdot ${columnTex(right)} = ?`,
    visual,
  });
}

function matrixVector(rng: Rng): Problem {
  let a = entry(rng);
  let b = entry(rng);
  let c = entry(rng);
  let d = entry(rng);
  let [x, y] = nonzeroPair(rng, -4, 4);
  let productX = a * x + b * y;
  let productY = c * x + d * y;
  for (let attempt = 0; attempt < 12 && productX === x && productY === y; attempt += 1) {
    a = entry(rng);
    b = entry(rng);
    c = entry(rng);
    d = entry(rng);
    [x, y] = nonzeroPair(rng, -4, 4);
    productX = a * x + b * y;
    productY = c * x + d * y;
  }
  if (productX === x && productY === y) {
    a = 1;
    b = 1;
    c = 0;
    d = 1;
    if (y === 0) y = 1;
    productX = x + y;
    productY = y;
  }
  const matrix = [
    [a, b],
    [c, d],
  ];
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Multiply the matrix\n${showMatrix(matrix)}\nby the vector <${x}, ${y}>.`,
    answer: [productX, productY],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [a, b, c, d, x, y],
    tex: `${bmatrix(matrix)} ${columnTex([x, y])} = ?`,
    matrix: [[productX], [productY]],
    visual: { kind: "matrix", matrix, vector: [x, y], caption: "matrix times vector" },
  });
}

function addVectors(rng: Rng): Problem {
  const [ax, ay] = nonzeroPair(rng);
  const [bx, by] = nonzeroPair(rng);
  return buildProblem({
    tierId: "linear-algebra",
    prompt: `Add the vectors <${ax}, ${ay}> and <${bx}, ${by}>.`,
    answer: [ax + bx, ay + by],
    tolerance: 0,
    formatHint: HINT_INTS,
    given: [ax, ay, bx, by],
    tex: `${columnTex([ax, ay])} + ${columnTex([bx, by])} = ?`,
    matrix: [[ax + bx], [ay + by]],
    visual: {
      kind: "vectors",
      vectors: [
        { x: ax, y: ay, label: "a" },
        { x: bx, y: by, label: "b" },
      ],
      join: "+",
      caption: "vector sum",
    },
  });
}

export function makeLinearAlgebra(rng: Rng): Problem {
  return rng.pick([determinant, dot, matrixVector, addVectors])(rng);
}
