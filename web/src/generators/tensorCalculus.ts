import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_INT, bmatrix, buildProblem } from "./format";
import { bandFor, type Band } from "./support";

const TIER = "tensor-calculus" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  // No visual: tex states the whole question.
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function componentWord(index: number): string {
  return index === 1 ? "first" : "second";
}

/** Diagonal metric: lowered component i is g_ii times v^i. */
function lowerDiagonal(rng: Rng): Problem {
  const g1 = rng.int(1, 5);
  const g2 = rng.int(1, 5);
  const v1 = rng.int(-4, 4);
  const v2 = rng.int(-4, 4);
  const index = rng.next() < 0.5 ? 1 : 2;
  const answer = index === 1 ? g1 * v1 : g2 * v2;
  return ask({
    prompt: `Lower index. The metric is diagonal with entries ${g1} and ${g2}. The vector components are ${v1} and ${v2}. On a diagonal metric, lowered component i is metric entry i times vector component i. What is the ${componentWord(index)} lowered component?`,
    answer,
    formatHint: HINT_INT,
    given: [g1, g2, v1, v2, index],
    tex: `g = \\mathrm{diag}(${g1}, ${g2}),\\quad v^{\\mu} = (${v1}, ${v2})\nv_{${index}} = ?`,
  });
}

/** Full symmetric metric: lowered component i is row i dotted with the vector. */
function lowerFull(rng: Rng): Problem {
  const g11 = rng.int(1, 4);
  const g22 = rng.int(1, 4);
  const g12 = rng.int(-2, 2);
  const v1 = rng.int(-3, 3);
  const v2 = rng.int(-3, 3);
  const index = rng.next() < 0.5 ? 1 : 2;
  const answer = index === 1 ? g11 * v1 + g12 * v2 : g12 * v1 + g22 * v2;
  return ask({
    prompt: `Lower index. The metric has rows (${g11}, ${g12}) and (${g12}, ${g22}). The vector components are ${v1} and ${v2}. Lowered component i is the dot product of metric row i with the vector. What is the ${componentWord(index)} lowered component?`,
    answer,
    formatHint: HINT_INT,
    given: [g11, g12, g22, v1, v2, index],
    tex: `g = ${bmatrix([[g11, g12], [g12, g22]])},\\quad v^{\\mu} = (${v1}, ${v2})\nv_{${index}} = ?`,
  });
}

/** Diagonal metric with integer inverse: raised component i is w_i / g_ii. */
function raiseDiagonal(rng: Rng): Problem {
  const g1 = rng.int(1, 4);
  const g2 = rng.int(1, 4);
  const up1 = rng.int(-3, 3);
  const up2 = rng.int(-3, 3);
  const w1 = g1 * up1;
  const w2 = g2 * up2;
  const index = rng.next() < 0.5 ? 1 : 2;
  return ask({
    prompt: `Raise index. The metric is diagonal with entries ${g1} and ${g2}. The lowered components are ${w1} and ${w2}. Divide lowered component i by metric entry i. What is the ${componentWord(index)} raised component?`,
    answer: index === 1 ? up1 : up2,
    formatHint: HINT_INT,
    given: [g1, g2, w1, w2, index],
    tex: `g = \\mathrm{diag}(${g1}, ${g2}),\\quad w_{\\mu} = (${w1}, ${w2})\nv^{${index}} = ?`,
  });
}

function christoffelFlat(): Problem {
  return ask({
    prompt: "Christoffel. The metric is dx^2 + dy^2 with constant diagonal entries. Every Christoffel symbol of a constant diagonal metric is 0. What is Gamma x yy?",
    answer: 0,
    formatHint: HINT_INT,
    given: [0],
    tex: "ds^{2} = dx^{2} + dy^{2}\n\\Gamma^{x}_{yy} = ?",
  });
}

/** Polar plane: Gamma^r_theta theta = -r. */
function christoffelPolar(rng: Rng): Problem {
  const radius = rng.int(1, 9);
  return ask({
    prompt: `Christoffel. In polar coordinates, Gamma r theta theta equals -r. At r = ${radius}, what is Gamma r theta theta?`,
    answer: -radius,
    formatHint: HINT_INT,
    given: [radius],
    tex: `\\Gamma^{r}_{\\theta\\theta} = -r,\\quad r = ${radius}\n\\Gamma^{r}_{\\theta\\theta} = ?`,
  });
}

/** Cartesian: Christoffel symbols vanish, so the covariant derivative is the ordinary derivative. */
function covariantCartesian(rng: Rng): Problem {
  const coefficient = rng.int(1, 8);
  return ask({
    prompt: `Covariant derivative. Coordinates are Cartesian, so every Christoffel symbol is 0 and the covariant derivative is the ordinary derivative. The component v x equals ${coefficient} times x. What is the x covariant derivative of v x?`,
    answer: coefficient,
    formatHint: HINT_INT,
    given: [coefficient],
    tex: `\\Gamma = 0,\\quad v^{x} = ${coefficient} x\n\\nabla_{x} v^{x} = ?`,
  });
}

/**
 * Polar: partial_theta of a theta-independent v^r is 0, and
 * Gamma^r_theta theta = -r, so nabla_theta v^r = -r * v^theta.
 */
function covariantPolar(rng: Rng): Problem {
  const radius = rng.int(1, 6);
  const theta = rng.int(-4, 4);
  return ask({
    prompt: `Covariant derivative. Gamma r theta theta equals -r. The component v r does not change with theta, and v theta equals ${theta}. Add Gamma r theta theta times v theta. At r = ${radius}, what is the theta covariant derivative of v r?`,
    answer: -radius * theta,
    formatHint: HINT_INT,
    given: [radius, theta],
    tex: `\\partial_{\\theta} v^{r} = 0,\\quad \\Gamma^{r}_{\\theta\\theta} = -r,\\quad v^{\\theta} = ${theta},\\quad r = ${radius}\n\\nabla_{\\theta} v^{r} = ?`,
  });
}

function ricciPlane(): Problem {
  return ask({
    prompt: "Ricci scalar. A flat plane has vanishing curvature. What is its Ricci scalar?",
    answer: 0,
    formatHint: HINT_INT,
    given: [0],
    tex: "\\text{flat plane}\nR = ?",
  });
}

/** Sphere of radius a: R = 2/a^2. Ask for a^2 R, which is 2. */
function ricciFactor(rng: Rng): Problem {
  const radius = rng.int(1, 5);
  return ask({
    prompt: `Ricci scalar. A sphere of radius a has Ricci scalar 2/a^2. Here a = ${radius}. What is a squared times the Ricci scalar?`,
    answer: 2,
    formatHint: HINT_INT,
    given: [radius],
    tex: `R = 2/a^{2},\\quad a = ${radius}\na^{2} R = ?`,
  });
}

function ricciUnitSphere(): Problem {
  return ask({
    prompt: "Ricci scalar. A sphere of radius a has Ricci scalar 2/a^2. Here a = 1. What is the Ricci scalar?",
    answer: 2,
    formatHint: HINT_INT,
    given: [1],
    tex: "R = 2/a^{2},\\quad a = 1\nR = ?",
  });
}

function divergenceConstant(): Problem {
  return ask({
    prompt: "Divergence. A constant vector field has divergence 0. The divergence theorem says the flux through a closed boundary equals the integral of the divergence. What is that flux?",
    answer: 0,
    formatHint: HINT_INT,
    given: [0],
    tex: "\\nabla_{i} v^{i} = 0\n\\text{flux through the closed boundary} = ?",
  });
}

/** div(x, 0) = 1, so the flux of a rectangle is its area. */
function divergenceArea(rng: Rng): Problem {
  const width = rng.int(2, 8);
  const height = rng.int(2, 8);
  return ask({
    prompt: `Divergence. v x equals x and v y equals 0, so the divergence is 1. The region is a rectangle of width ${width} and height ${height}. The flux through the closed boundary equals the integral of the divergence. What is that flux?`,
    answer: width * height,
    formatHint: HINT_INT,
    given: [width, height],
    tex: `\\nabla_{i} v^{i} = 1,\\quad ${width} \\times ${height}\n\\text{flux} = ?`,
  });
}

/** div(a x, b y) = a + b, so the flux is (a + b) times the area. */
function divergenceLinear(rng: Rng): Problem {
  const left = rng.int(1, 4);
  const right = rng.int(0, 4);
  const width = rng.int(2, 6);
  const height = rng.int(2, 6);
  return ask({
    prompt: `Divergence. v x equals ${left} times x and v y equals ${right} times y. The divergence is the sum of those coefficients. The region is a rectangle of width ${width} and height ${height}. The flux through the closed boundary equals the integral of the divergence. What is that flux?`,
    answer: (left + right) * width * height,
    formatHint: HINT_INT,
    given: [left, right, width, height],
    tex: `\\nabla_{i} v^{i} = ${left} + ${right},\\quad ${width} \\times ${height}\n\\text{flux} = ?`,
  });
}

export function makeTensorCalculus(rng: Rng, solved = 0): Problem {
  const band: Band = bandFor(solved);
  if (band === "early") {
    return rng.pick([lowerDiagonal, christoffelFlat, covariantCartesian, ricciPlane, divergenceConstant])(rng);
  }
  if (band === "mid") {
    return rng.pick([lowerFull, raiseDiagonal, christoffelPolar, ricciFactor, divergenceArea])(rng);
  }
  return rng.pick([raiseDiagonal, christoffelPolar, covariantPolar, ricciUnitSphere, divergenceLinear])(rng);
}
