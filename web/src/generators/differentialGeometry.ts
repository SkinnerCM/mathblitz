import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, buildProblem } from "./format";
import { bandFor } from "./support";

const TIER = "differential-geometry" as const;

const TRIPLES: readonly (readonly [number, number, number])[] = [
  [3, 4, 5],
  [5, 12, 13],
  [6, 8, 10],
  [7, 24, 25],
  [8, 15, 17],
  [9, 12, 15],
  [9, 40, 41],
  [11, 60, 61],
  [12, 16, 20],
  [12, 35, 37],
  [20, 21, 29],
  [28, 45, 53],
];

export function curvatureRatio(small: number, large: number): number {
  return large / small;
}

export function speedOf(a: number, b: number): number {
  return Math.round(Math.hypot(a, b));
}

/** x-component of the 90-degree counterclockwise normal to (a, b). */
export function normalX(b: number): number {
  return -b;
}

function ask(problem: Omit<Problem, "tierId" | "tolerance">): Problem {
  return buildProblem({ ...problem, tolerance: 0, tierId: TIER });
}

function signedPair(rng: Rng): [number, number] {
  const [a, b] = rng.pick(TRIPLES);
  const swap = rng.int(0, 1) === 1;
  const left = (swap ? b : a) * (rng.int(0, 1) === 1 ? -1 : 1);
  const right = (swap ? a : b) * (rng.int(0, 1) === 1 ? -1 : 1);
  return [left, right];
}

function ratioProblem(rng: Rng): Problem {
  const small = rng.int(1, 6);
  const times = rng.int(2, 6);
  const large = small * times;
  return ask({
    prompt: `Curvature ratio. Circle A has radius ${small} and circle B has radius ${large}. The curvature of A is how many times the curvature of B?`,
    answer: curvatureRatio(small, large),
    formatHint: HINT_INT,
    given: [small, large],
    tex: `r_A = ${small},\\ r_B = ${large},\\ \\kappa_A / \\kappa_B = ?`,
  });
}

function radiusProblem(rng: Rng): Problem {
  const radius = rng.int(2, 12);
  return ask({
    prompt: `Osculating radius. A plane curve has curvature 1/${radius}. What is the radius of the osculating circle?`,
    answer: radius,
    formatHint: HINT_INT,
    given: [radius],
    tex: `\\kappa = 1/${radius},\\quad r = ?`,
  });
}

function speedProblem(rng: Rng): Problem {
  const [a, b] = signedPair(rng);
  return ask({
    prompt: `Speed. A curve has velocity (${a}, ${b}). What is its speed?`,
    answer: speedOf(a, b),
    formatHint: HINT_INT,
    given: [a, b],
    tex: `v = (${a}, ${b}),\\quad |v| = ?`,
  });
}

function normalProblem(rng: Rng): Problem {
  let a = 0;
  let b = 0;
  while (a === 0 && b === 0) {
    a = rng.int(-8, 8);
    b = rng.int(-8, 8);
  }
  return ask({
    prompt: `Normal. The tangent vector is (${a}, ${b}). Rotating it 90 degrees counterclockwise gives the normal. What is the x-component of that normal?`,
    answer: normalX(b),
    formatHint: HINT_INT,
    given: [a, b],
    tex: `T = (${a}, ${b}),\\quad N_x = ?`,
  });
}

function derivativeProblem(rng: Rng): Problem {
  const kappa = rng.int(1, 6);
  const [nx, ny] = rng.pick([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const);
  return ask({
    prompt: `Curvature derivative. Curvature kappa is ${kappa} and the unit normal is (${nx}, ${ny}). What is the y-component of dT/ds?`,
    answer: kappa * ny,
    formatHint: HINT_INT,
    given: [kappa, nx, ny],
    tex: `\\kappa = ${kappa},\\ N = (${nx}, ${ny}),\\ (\\kappa N)_y = ?`,
  });
}

function torsionProblem(_rng: Rng): Problem {
  return ask({
    prompt: `Torsion. A plane curve lies in the xy-plane. What is its torsion?`,
    answer: 0,
    formatHint: HINT_INT,
    given: [0],
    tex: `\\text{plane curve},\\ \\tau = ?`,
  });
}

function dotProblem(_rng: Rng): Problem {
  return ask({
    prompt: `Frenet dot. T and N are the unit tangent and unit normal of a plane curve. What is their dot product?`,
    answer: 0,
    formatHint: HINT_INT,
    given: [0],
    tex: `T \\cdot N = ?`,
  });
}

function unitProblem(_rng: Rng): Problem {
  return ask({
    prompt: `Unit tangent. The Frenet tangent T is a unit vector. What is its length?`,
    answer: 1,
    formatHint: HINT_INT,
    given: [0],
    tex: `|T| = ?`,
  });
}

function frameProblem(_rng: Rng): Problem {
  return ask({
    prompt: `Frenet count. How many vectors are in the Frenet frame of a plane curve?`,
    answer: 2,
    formatHint: HINT_INT,
    given: [0],
    tex: `\\text{plane Frenet frame} = ?`,
  });
}

export function makeDifferentialGeometry(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([ratioProblem, radiusProblem])(rng);
  if (band === "mid") return rng.pick([speedProblem, normalProblem])(rng);
  return rng.pick([derivativeProblem, torsionProblem, dotProblem, unitProblem, frameProblem])(rng);
}
