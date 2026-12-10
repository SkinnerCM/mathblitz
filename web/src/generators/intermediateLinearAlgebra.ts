import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, bmatrix, buildProblem } from "./format";
import { bandFor, yesNo } from "./support";

const TIER = "intermediate-linear-algebra" as const;
const YES_NO = "\\text{(y) yes} \\qquad \\text{(n) no}";

type Vec = [number, number, number];

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question, and a placeholder card would draw an unrelated scene.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function vec(values: readonly number[]): string {
  return `(${values.join(", ")})`;
}

/** `+ 3\mathbf{v}`, `- \mathbf{v}`, or the first term without a leading plus. */
function signed(coeff: number, symbol: string, first = false): string {
  const size = Math.abs(coeff) === 1 ? "" : String(Math.abs(coeff));
  if (first) return `${coeff < 0 ? "-" : ""}${size}${symbol}`;
  return ` ${coeff < 0 ? "-" : "+"} ${size}${symbol}`;
}

function dot3(left: readonly number[], right: readonly number[]): number {
  return left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0);
}

function parallel(left: Vec, right: Vec): boolean {
  const cross = [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
  return cross.every((value) => value === 0);
}

function randomVec(rng: Rng, lo = -3, hi = 3): Vec {
  return [rng.int(lo, hi), rng.int(lo, hi), rng.int(lo, hi)];
}

// ---------- complements and direct sums ----------

function orthoScaled(rng: Rng): Problem {
  const right = rng.int(1, 4);
  const down = rng.int(1, 4);
  return ask({
    prompt: `In R^2, U is the span of (${right}, ${down}). Give the basis vector of the orthogonal complement whose first entry is 1. Enter x, y.`,
    answer: [1, -right / down],
    formatHint: HINT_FRAC,
    upTo: "nonzero-scale",
    given: [right, down],
    tex: `U = \\operatorname{span}\\{(${right}, ${down})\\} \\subset \\mathbb{R}^{2}\n\\text{basis vector of } U^{\\perp} \\text{ with } x = 1\n(x, y) = ?`,
  });
}

function orthoOpen(rng: Rng): Problem {
  const right = rng.int(-4, 4) || 1;
  const down = rng.int(1, 4);
  return ask({
    prompt: `In R^2, U is the span of (${right}, ${down}). Give any nonzero vector orthogonal to U. Enter x, y.`,
    answer: [down, -right],
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [right, down],
    tex: `U = \\operatorname{span}\\{(${right}, ${down})\\} \\subset \\mathbb{R}^{2}\n\\text{any nonzero } \\mathbf{v} \\in U^{\\perp}\n\\mathbf{v} = (x, y) = ?`,
  });
}

function coordinatePair(rng: Rng): [number, number] {
  const first = rng.int(1, 4);
  let second = rng.int(1, 4);
  if (second === first) second = (first % 4) + 1;
  return first < second ? [first, second] : [second, first];
}

function intersectionDim(rng: Rng): Problem {
  const [a, b] = coordinatePair(rng);
  const [c, d] = coordinatePair(rng);
  const shared = [a, b].filter((index) => index === c || index === d).length;
  return ask({
    prompt: `In R^4, U is the span of e_${a} and e_${b}, and W is the span of e_${c} and e_${d}. What is the dimension of U intersect W?`,
    answer: shared,
    formatHint: HINT_INT,
    given: [a, b, c, d],
    tex: `U = \\operatorname{span}\\{\\mathbf{e}_{${a}}, \\mathbf{e}_{${b}}\\},\\quad W = \\operatorname{span}\\{\\mathbf{e}_{${c}}, \\mathbf{e}_{${d}}\\} \\subset \\mathbb{R}^{4}\n\\dim(U \\cap W) = ?`,
  });
}

function sumDimension(rng: Rng): Problem {
  const dimU = rng.int(1, 4);
  const dimW = rng.int(1, 4);
  const shared = rng.int(0, Math.min(dimU, dimW));
  return ask({
    prompt: `dim U = ${dimU}, dim W = ${dimW}, and dim(U intersect W) = ${shared}. What is dim(U + W)?`,
    answer: dimU + dimW - shared,
    formatHint: HINT_INT,
    given: [dimU, dimW, shared],
    tex: `\\dim U = ${dimU},\\quad \\dim W = ${dimW},\\quad \\dim(U \\cap W) = ${shared}\n\\dim(U + W) = ?`,
  });
}

function directChoice(rng: Rng): Problem {
  const dimU = rng.int(1, 3);
  const dimW = rng.int(1, 3);
  const shared = rng.next() < 0.5 ? 0 : rng.int(1, Math.min(dimU, dimW));
  return ask({
    prompt: `dim U = ${dimU}, dim W = ${dimW}, and dim(U intersect W) = ${shared}. Is the sum a direct sum?`,
    answer: [],
    formatHint: "Enter yes (y) or no (n).",
    choice: yesNo(shared === 0 ? "yes" : "no"),
    given: [dimU, dimW, shared],
    tex: `\\dim U = ${dimU},\\quad \\dim W = ${dimW},\\quad \\dim(U \\cap W) = ${shared}\n\\text{Is } U + W \\text{ a direct sum } U \\oplus W\\text{?}\n${YES_NO}`,
  });
}

function directFollows(rng: Rng): Problem {
  const dimU = rng.int(1, 3);
  const dimW = rng.int(1, 3);
  const choice: ChoiceSpec = {
    correct: "direct",
    options: [
      { token: "direct", label: "V is the direct sum of U and W", letter: "d" },
      { token: "equal", label: "U equals W", letter: "e" },
      { token: "zero", label: "U or W is {0}", letter: "z" },
    ],
  };
  return ask({
    prompt: `U and W are subspaces of V with dim U = ${dimU} and dim W = ${dimW}. U intersect W is {0} and dim V = ${dimU + dimW}. Which follows?`,
    answer: [],
    formatHint: "Enter direct (d), equal (e), or zero (z).",
    choice,
    given: [dimU, dimW],
    tex: `U, W \\subseteq V,\\quad \\dim U = ${dimU},\\ \\dim W = ${dimW},\\ \\dim V = ${dimU + dimW},\\quad U \\cap W = \\{\\mathbf{0}\\}\n\\text{Which follows?}\n\\text{(d) } V = U \\oplus W \\qquad \\text{(e) } U = W \\qquad \\text{(z) } U \\text{ or } W = \\{\\mathbf{0}\\}`,
  });
}

// ---------- Gram-Schmidt ----------

const FIRSTS: readonly Vec[] = [
  [1, 1, 1],
  [1, 0, 1],
  [1, 1, 0],
  [0, 1, 1],
  [1, -1, 0],
  [1, 0, -1],
  [0, 1, -1],
  [1, -1, 1],
];

/** v1, v2 with v2 not parallel to v1. When `whole` is set, u2 = v2 - proj has integer entries. */
function gramPair(rng: Rng, whole: boolean): { v1: Vec; v2: Vec; norm: number; along: number } {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const v1 = rng.pick(FIRSTS);
    const v2 = randomVec(rng);
    const norm = dot3(v1, v1);
    const along = dot3(v2, v1);
    if (parallel(v1, v2) || along === 0) continue;
    if (whole && along % norm !== 0) continue;
    return { v1, v2, norm, along };
  }
  return { v1: [1, 1, 1], v2: [1, 0, 2], norm: 3, along: 3 };
}

function gramSecond(rng: Rng): Problem {
  const { v1, v2, norm, along } = gramPair(rng, true);
  const ratio = along / norm;
  const u2 = v2.map((value, index) => value - ratio * (v1[index] ?? 0));
  return ask({
    prompt: `Apply Gram-Schmidt to v1 = ${vec(v1)} then v2 = ${vec(v2)}, without normalizing. Enter u2 = v2 - proj onto v1 of v2. Enter x, y, z.`,
    answer: u2,
    formatHint: HINT_INTS,
    given: [...v1, ...v2],
    tex: `\\mathbf{v}_1 = ${vec(v1)},\\quad \\mathbf{v}_2 = ${vec(v2)}\n\\mathbf{u}_2 = \\mathbf{v}_2 - \\frac{\\mathbf{v}_2 \\cdot \\mathbf{v}_1}{\\mathbf{v}_1 \\cdot \\mathbf{v}_1}\\,\\mathbf{v}_1 = ?`,
  });
}

function gramOpen(rng: Rng): Problem {
  const { v1, v2, norm, along } = gramPair(rng, false);
  // norm * u2 is an integer multiple of the second Gram-Schmidt direction.
  const scaled = v2.map((value, index) => norm * value - along * (v1[index] ?? 0));
  return ask({
    prompt: `Apply Gram-Schmidt to v1 = ${vec(v1)} then v2 = ${vec(v2)}. Enter the second orthogonal vector at any nonzero scale. Enter x, y, z.`,
    answer: scaled,
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [...v1, ...v2],
    tex: `\\mathbf{v}_1 = ${vec(v1)},\\quad \\mathbf{v}_2 = ${vec(v2)}\n\\text{Gram-Schmidt direction}\n\\mathbf{u}_2 \\perp \\mathbf{v}_1\n\\text{any nonzero multiple}\n\\mathbf{u}_2 = (x, y, z) = ?`,
  });
}

/** A random signed permutation. Gram-Schmidt commutes with it, so u3 moves the same way. */
function signedPermutation(rng: Rng): (v: Vec) => Vec {
  const orders: readonly [number, number, number][] = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  const order = rng.pick(orders);
  const signs: Vec = [rng.pick([-1, 1]), rng.pick([-1, 1]), rng.pick([-1, 1])];
  return (v) => [signs[0] * v[order[0]], signs[1] * v[order[1]], signs[2] * v[order[2]]];
}

function gramThird(rng: Rng): Problem {
  const move = signedPermutation(rng);
  const v1 = move([1, 1, 0]);
  const v2 = move([1, 0, 1]);
  const v3 = move([0, 1, 1]);
  const u3 = move([-1, 1, 1]);
  return ask({
    prompt: `Apply Gram-Schmidt to v1 = ${vec(v1)}, v2 = ${vec(v2)}, v3 = ${vec(v3)}. Enter the third orthogonal vector at any nonzero scale. Enter x, y, z.`,
    answer: u3,
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [...v1, ...v2, ...v3],
    tex: `\\mathbf{v}_1 = ${vec(v1)}\n\\mathbf{v}_2 = ${vec(v2)}\n\\mathbf{v}_3 = ${vec(v3)}\n\\text{Gram-Schmidt direction}\n\\mathbf{u}_3 \\perp \\mathbf{v}_1, \\mathbf{v}_2\n\\text{any nonzero multiple}\n\\mathbf{u}_3 = (x, y, z) = ?`,
  });
}

// ---------- null space and rank-nullity ----------

function nullityCount(rng: Rng): Problem {
  const width = rng.pick([3, 4]);
  const first = Array.from({ length: width }, () => rng.int(-3, 3));
  if (first[0] === 0) first[0] = rng.pick([1, 2, -1]);
  const rankOne = rng.next() < 0.5;
  let second: number[];
  if (rankOne) {
    const factor = rng.pick([-2, -1, 2, 3]);
    second = first.map((value) => factor * value);
  } else {
    second = first.map(() => rng.int(-3, 3));
    // Make the 2 by 2 minor on columns 1 and 2 nonzero, so the rows are independent.
    if ((first[0] ?? 0) * (second[1] ?? 0) - (first[1] ?? 0) * (second[0] ?? 0) === 0) second[1] = (second[1] ?? 0) + 1;
  }
  const rows = [first, second];
  return ask({
    prompt: `A has rows ${vec(first)} and ${vec(second)}. How many vectors are in a basis of its null space?`,
    answer: width - (rankOne ? 1 : 2),
    formatHint: HINT_INT,
    given: [...first, ...second],
    tex: `A = ${bmatrix(rows)}\n\\dim \\operatorname{null}(A) = ?`,
  });
}

function rankNullity(rng: Rng): Problem {
  const rows = rng.int(2, 5);
  const cols = rng.int(2, 6);
  const rank = rng.int(1, Math.min(rows, cols));
  return ask({
    prompt: `A is ${rows} by ${cols} with rank ${rank}. What is the dimension of its null space?`,
    answer: cols - rank,
    formatHint: HINT_INT,
    given: [rows, cols, rank],
    tex: `A \\text{ is } ${rows} \\times ${cols},\\quad \\operatorname{rank} A = ${rank}\n\\dim \\operatorname{null}(A) = ?`,
  });
}

function nullFixed(rng: Rng): Problem {
  const yWeight = rng.pick([-3, -2, -1, 1, 2, 3]);
  const zWeight = rng.pick([-3, -2, -1, 1, 2, 3]);
  return ask({
    prompt: `Solve x ${yWeight < 0 ? "-" : "+"} ${Math.abs(yWeight)}y ${zWeight < 0 ? "-" : "+"} ${Math.abs(zWeight)}z = 0 with y = 1 and z = 0. Enter x, y, z.`,
    answer: [-yWeight, 1, 0],
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [yWeight, zWeight],
    tex: `x${signed(yWeight, "y")}${signed(zWeight, "z")} = 0\n\\text{solution with } y = 1,\\ z = 0\n(x, y, z) = ?`,
  });
}

// ---------- linear functionals ----------

function recoverFunctional(rng: Rng): Problem {
  const values = [rng.int(-3, 4), rng.int(-3, 4), rng.int(-3, 4)];
  return ask({
    prompt: `f is linear on R^3, f(1, 0, 0) = ${values[0]}, f(0, 1, 0) = ${values[1]}, and f(0, 0, 1) = ${values[2]}. Enter the vector c such that f(x) = c dot x.`,
    answer: values,
    formatHint: HINT_INTS,
    given: values,
    tex: `f : \\mathbb{R}^{3} \\to \\mathbb{R} \\text{ linear}\nf(\\mathbf{e}_1) = ${values[0]},\\quad f(\\mathbf{e}_2) = ${values[1]},\\quad f(\\mathbf{e}_3) = ${values[2]}\nf(\\mathbf{x}) = \\mathbf{c} \\cdot \\mathbf{x},\\quad \\mathbf{c} = ?`,
  });
}

function evaluateFunctional(rng: Rng): Problem {
  const coeff = [rng.int(-3, 3), rng.int(-3, 3), rng.int(-3, 3)];
  const point = [rng.int(-2, 3), rng.int(-2, 3), rng.int(-2, 3)];
  return ask({
    prompt: `f(x) = (${coeff.join(", ")}) dot x. What is f(${point.join(", ")})?`,
    answer: dot3(coeff, point),
    formatHint: HINT_INT,
    given: [...coeff, ...point],
    tex: `f(\\mathbf{x}) = ${vec(coeff)} \\cdot \\mathbf{x}\nf${vec(point)} = ?`,
  });
}

function linearityCombo(rng: Rng): Problem {
  const atU = rng.int(-5, 6);
  const atV = rng.int(-5, 6);
  const s = rng.pick([-3, -2, 2, 3, 4]);
  const t = rng.pick([-3, -2, -1, 1, 2, 3]);
  return ask({
    prompt: `f is linear, f(u) = ${atU}, and f(v) = ${atV}. What is f(${s}u ${t < 0 ? "-" : "+"} ${Math.abs(t)}v)?`,
    answer: s * atU + t * atV,
    formatHint: HINT_INT,
    given: [atU, atV, s, t],
    tex: `f \\text{ linear},\\quad f(\\mathbf{u}) = ${atU},\\quad f(\\mathbf{v}) = ${atV}\nf(${signed(s, "\\mathbf{u}", true)}${signed(t, "\\mathbf{v}")}) = ?`,
  });
}

// ---------- spectral theorem ----------

/** A = pI + t v v^T with v = (1, k): eigenvalue p on (-k, 1) and p + t(1 + k^2) on (1, k). */
function symmetricFamily(rng: Rng): { rows: number[][]; low: number; high: number; k: number } {
  const p = rng.int(-2, 3);
  const t = rng.int(1, 2);
  const k = rng.pick([-2, -1, 1, 2]);
  const rows = [
    [p + t, t * k],
    [t * k, p + t * k * k],
  ];
  return { rows, low: p, high: p + t * (1 + k * k), k };
}

function eigenCoordinate(rng: Rng): Problem {
  const { rows, high, k } = symmetricFamily(rng);
  return ask({
    prompt: `A has rows (${rows[0]?.join(", ")}) and (${rows[1]?.join(", ")}). Give the eigenvector for eigenvalue ${high} whose first entry is 1. Enter x, y.`,
    answer: [1, k],
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [...(rows[0] ?? []), ...(rows[1] ?? []), high],
    tex: `A = ${bmatrix(rows)},\\quad A\\mathbf{v} = ${high}\\,\\mathbf{v}\n\\text{eigenvector with } x = 1\n\\mathbf{v} = (x, y) = ?`,
  });
}

function eigenOpen(rng: Rng): Problem {
  const { rows, low, k } = symmetricFamily(rng);
  return ask({
    prompt: `A has rows (${rows[0]?.join(", ")}) and (${rows[1]?.join(", ")}). Give any nonzero eigenvector for eigenvalue ${low}. Enter x, y.`,
    answer: [-k, 1],
    formatHint: HINT_INTS,
    upTo: "nonzero-scale",
    given: [...(rows[0] ?? []), ...(rows[1] ?? []), low],
    tex: `A = ${bmatrix(rows)},\\quad A\\mathbf{v} = ${low}\\,\\mathbf{v}\n\\text{any nonzero eigenvector}\n\\mathbf{v} = (x, y) = ?`,
  });
}

function eigenValuesSym(rng: Rng): Problem {
  const { rows, low, high } = symmetricFamily(rng);
  return ask({
    prompt: `What are the eigenvalues of the symmetric matrix with rows (${rows[0]?.join(", ")}) and (${rows[1]?.join(", ")})? Enter the smaller one first.`,
    answer: [low, high],
    formatHint: HINT_INTS,
    given: [...(rows[0] ?? []), ...(rows[1] ?? [])],
    tex: `A = ${bmatrix(rows)} = A^{\\mathsf{T}}\n\\text{eigenvalues } \\lambda_1 < \\lambda_2\n(\\lambda_1, \\lambda_2) = ?`,
  });
}

function eigenTrace(rng: Rng): Problem {
  const values = [rng.int(-3, 4), rng.int(-3, 4), rng.int(-3, 4)];
  const askDet = rng.next() < 0.5;
  const [a, b, c] = [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0];
  return ask({
    prompt: `A real symmetric 3 by 3 matrix has eigenvalues ${values.join(", ")}. What is its ${askDet ? "determinant" : "trace"}?`,
    answer: askDet ? a * b * c : a + b + c,
    formatHint: HINT_INT,
    given: values,
    tex: `A = A^{\\mathsf{T}} \\in \\mathbb{R}^{3 \\times 3},\\quad \\text{eigenvalues } ${values.join(", ")}\n${askDet ? "\\det A" : "\\operatorname{tr} A"} = ?`,
  });
}

function spectralChoice(): Problem {
  const choice: ChoiceSpec = {
    correct: "orthogonal",
    options: [
      { token: "orthogonal", label: "it has an orthonormal basis of real eigenvectors", letter: "o" },
      { token: "singular", label: "it is always singular", letter: "s" },
      { token: "complex", label: "its eigenvalues need not be real", letter: "c" },
    ],
  };
  return ask({
    prompt: "Which statement is the spectral theorem for a real symmetric matrix?",
    answer: [],
    formatHint: "Enter orthogonal (o), singular (s), or complex (c).",
    choice,
    tex: "A = A^{\\mathsf{T}} \\text{ real}\n\\text{Which statement is the spectral theorem?}\n\\text{(o) an orthonormal basis of real eigenvectors exists}\n\\text{(s) } A \\text{ is singular} \\qquad \\text{(c) eigenvalues may be complex}",
  });
}

export function makeIntermediateLinearAlgebra(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") {
    return rng.pick([orthoScaled, orthoOpen, intersectionDim, sumDimension, recoverFunctional, evaluateFunctional])(rng);
  }
  if (band === "mid") {
    return rng.pick([directChoice, gramSecond, gramOpen, nullityCount, rankNullity, nullFixed, linearityCombo, eigenCoordinate, eigenOpen])(rng);
  }
  return rng.pick([gramThird, gramOpen, eigenValuesSym, eigenTrace, spectralChoice, directFollows, nullityCount, eigenOpen])(rng);
}
