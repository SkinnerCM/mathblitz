import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, buildProblem, hideAnswer, nonzero } from "./format";

function grid(fn: (x: number, y: number) => number, prompt: string, answers: readonly number[]): number[][] {
  const rows: number[][] = [];
  for (let row = 0; row <= 8; row += 1) {
    const y = -2 + row * 0.5;
    const heights: number[] = [];
    for (let col = 0; col <= 8; col += 1) {
      const x = -2 + col * 0.5;
      heights.push(hideAnswer(fn(x, y), prompt, answers));
    }
    rows.push(heights);
  }
  return rows;
}

function monic(coeff: number, body: string, leading: boolean): string {
  const mag = Math.abs(coeff);
  const piece = mag === 1 ? body : `${mag}${body}`;
  if (leading) return coeff < 0 ? `-${piece}` : piece;
  return `${coeff < 0 ? "-" : "+"} ${piece}`;
}

function partial(rng: Rng): Problem {
  const a = nonzero(rng, -3, 3);
  const b = nonzero(rng, -4, 4);
  const x = rng.int(-2, 3);
  const y = rng.int(-2, 3);
  const alongX = rng.next() < 0.5;
  const answer = alongX ? 2 * a * x * y + b : a * x * x;
  const which = alongX ? "x" : "y";
  const plain = `${monic(a, "x^2 y", true)} ${monic(b, "x", false)}`;
  const prompt = `Let f(x, y) = ${plain}. What is f_${which}(${x}, ${y})?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, x, y],
    tex: `f(x, y) = ${monic(a, "x^{2}y", true)} ${monic(b, "x", false)}\nf_{${which}}(${x}, ${y}) = ?`,
    visual: { kind: "surface", rows: grid((u, v) => a * u * u * v + b * u, prompt, [answer]), caption: "surface" },
  });
}

function gradient(rng: Rng): Problem {
  const a = nonzero(rng, -3, 3);
  const b = nonzero(rng, -3, 3);
  const x = nonzero(rng, -3, 3);
  const y = nonzero(rng, -3, 3);
  const answer = [2 * a * x, 2 * b * y];
  const prompt = `Let f(x, y) = ${monic(a, "x^2", true)} ${monic(b, "y^2", false)}. What is the gradient at (${x}, ${y})?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, b, x, y],
    matrix: answer.map((value) => [value]),
    tex: `f(x, y) = ${monic(a, "x^{2}", true)} ${monic(b, "y^{2}", false)}\n\\nabla f(${x}, ${y}) = ?`,
    visual: { kind: "surface", rows: grid((u, v) => a * u * u + b * v * v, prompt, answer), caption: "surface" },
  });
}

function directional(rng: Rng): Problem {
  const xCoeff = rng.pick([5, 10, 15]);
  const yCoeff = rng.pick([5, 10]);
  const answer = (xCoeff * 3) / 5 + (yCoeff * 4) / 5;
  const prompt = `Let f(x, y) = ${xCoeff}x + ${yCoeff}y. What is the directional derivative along the unit vector (3/5, 4/5)?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: Number.isInteger(answer) ? HINT_INT : HINT_FRAC,
    given: [xCoeff, yCoeff, 3, 4, 5],
    tex: `f(x, y) = ${xCoeff}x + ${yCoeff}y\nD_{\\mathbf{u}} f,\\ \\mathbf{u} = \\left(\\frac{3}{5}, \\frac{4}{5}\\right) = ?`,
    visual: { kind: "surface", rows: grid((u, v) => xCoeff * u + yCoeff * v, prompt, [answer]), caption: "surface" },
  });
}

function tangentPlane(rng: Rng): Problem {
  const x0 = rng.pick([1, 2]);
  const y0 = rng.pick([1, 2]);
  const dx = rng.pick([1, -1]);
  const dy = rng.pick([0, 1]);
  const value = x0 * x0 + y0 * y0 + 2 * x0 * dx + 2 * y0 * dy;
  const prompt = `The surface z = x^2 + y^2 has a tangent plane at (${x0}, ${y0}). What is that plane's z-value at (${x0 + dx}, ${y0 + dy})?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer: value,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [x0, y0, dx, dy],
    tex: `z = x^{2} + y^{2} \\text{ at } (${x0}, ${y0})\nz_{\\text{plane}}(${x0 + dx}, ${y0 + dy}) = ?`,
    visual: { kind: "surface", rows: grid((u, v) => u * u + v * v, prompt, [value]), caption: "surface" },
  });
}

function secondTest(rng: Rng): Problem {
  const a = nonzero(rng, -4, 4);
  const b = nonzero(rng, -4, 4);
  const correct = a > 0 && b > 0 ? "min" : a < 0 && b < 0 ? "max" : "saddle";
  const prompt = `For f(x, y) = ${monic(a, "x^2", true)} ${monic(b, "y^2", false)}, the only critical point is the origin. Is it a min, a max, or a saddle?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: "Enter min (m), max (M), or saddle (s).",
    choice: {
      correct,
      options: [
        { token: "min", label: "minimum", aliases: ["min"], letter: "m" },
        { token: "max", label: "maximum", aliases: ["max"], letter: "M" },
        { token: "saddle", label: "saddle", letter: "s" },
      ],
    },
    tex: `f(x, y) = ${monic(a, "x^{2}", true)} ${monic(b, "y^{2}", false)}\n{\\small \\text{min (m)} \\quad \\text{or} \\quad \\text{max (M)} \\quad \\text{or} \\quad \\text{saddle (s)}?}`,
    visual: { kind: "surface", rows: grid((u, v) => a * u * u + b * v * v, prompt, []), caption: "critical point" },
  });
}

function limitValue(rng: Rng): Problem {
  const x = rng.int(1, 4);
  const y = rng.int(-3, 3);
  const a = nonzero(rng, -3, 3);
  const answer = a * x * x - y;
  const prompt = `What is the limit as (x, y) approaches (${x}, ${y}) of ${monic(a, "x^2", true)} - y?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [a, x, y],
    tex: `\\lim_{(x, y) \\to (${x}, ${y})} (${monic(a, "x^{2}", true)} - y) = ?`,
    visual: { kind: "surface", rows: grid((u, v) => a * u * u - v, prompt, [answer]), caption: "limit" },
  });
}

function limitDne(rng: Rng): Problem {
  const swapped = rng.next() < 0.5;
  const correct = "dne";
  const numerator = swapped ? "y^{2} - x^{2}" : "x^{2} - y^{2}";
  const prompt = `Does the limit as (x, y) approaches (0, 0) of (${swapped ? "y^2 - x^2" : "x^2 - y^2"}) / (x^2 + y^2) exist?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer: [],
    tolerance: 0,
    formatHint: "Enter exists (e) or does not exist (d).",
    choice: {
      correct,
      options: [
        { token: "exists", label: "exists", letter: "e" },
        { token: "dne", label: "does not exist", aliases: ["dne"], letter: "d" },
      ],
    },
    tex: `\\lim_{(x, y) \\to (0, 0)} \\frac{${numerator}}{x^{2} + y^{2}}\n{\\small \\text{exists (e)} \\quad \\text{or} \\quad \\text{does not exist (d)}?}`,
    visual: {
      kind: "surface",
      rows: grid((u, v) => {
        const den = u * u + v * v;
        if (den < 0.2) return 0;
        const raw = (u * u - v * v) / den;
        return swapped ? -raw : raw;
      }, prompt, []),
      caption: "two paths",
    },
  });
}

function lagrange(rng: Rng): Problem {
  const k = rng.pick([4, 6, 8, 10]);
  const answer = (k * k) / 4;
  const prompt = `What is the maximum of xy subject to x + y = ${k}, with x and y positive?`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [k],
    tex: `\\text{maximize } xy \\text{ subject to } x + y = ${k}\n\\text{maximum} = ?`,
    visual: {
      kind: "levels",
      curves: [[{ x: 0, y: k }, { x: k, y: 0 }]],
      caption: "constraint",
    },
  });
}

function doubleIntegral(rng: Rng): Problem {
  const width = rng.pick([2, 4]);
  const height = rng.int(1, 4);
  const answer = (height * width * width) / 2 + height * height * width;
  const prompt = `Evaluate the integral from x = 0 to ${width} of the integral from y = 0 to ${height} of (x + 2y) dy dx.`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [width, height],
    tex: `\\int_{0}^{${width}} \\int_{0}^{${height}} (x + 2y) \\, dy \\, dx = ?`,
    visual: {
      kind: "levels",
      curves: [[
        { x: 0, y: 0 },
        { x: width, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
        { x: 0, y: 0 },
      ]],
      caption: "region",
    },
  });
}

function tripleIntegral(rng: Rng): Problem {
  const depth = rng.pick([2, 3]);
  const height = rng.pick([2, 4]);
  const width = rng.int(1, 3);
  const answer = width * height * depth * depth;
  const prompt = `Evaluate the integral from x = 0 to ${width}, y = 0 to ${height}, and z = 0 to ${depth} of 2z dz dy dx.`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [width, height, depth],
    tex: `\\int_{0}^{${width}} \\int_{0}^{${height}} \\int_{0}^{${depth}} 2z \\, dz \\, dy \\, dx = ?`,
    visual: {
      kind: "levels",
      curves: [[
        { x: 0, y: 0 },
        { x: width, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
        { x: 0, y: 0 },
      ]],
      caption: "base of the box",
    },
  });
}

function polar(rng: Rng): Problem {
  const angle = rng.pick([2, 4]);
  const radius = rng.pick([2, 3]);
  const answer = (angle * radius * radius) / 2;
  const prompt = `Using the polar Jacobian r, evaluate the integral from theta = 0 to ${angle} of the integral from r = 0 to ${radius} of r dr d theta.`;
  return buildProblem({
    tierId: "multivariable",
    prompt,
    answer,
    tolerance: 0,
    formatHint: HINT_INT,
    given: [angle, radius],
    tex: `\\int_{0}^{${angle}} \\int_{0}^{${radius}} r \\, dr \\, d\\theta = ?`,
    visual: {
      kind: "levels",
      curves: [Array.from({ length: 24 }, (_, index) => {
        const theta = (angle * index) / 23;
        return { x: radius * Math.cos(theta), y: radius * Math.sin(theta) };
      })],
      caption: "polar region",
    },
  });
}

export function makeMultivariable(rng: Rng): Problem {
  return rng.pick([
    partial,
    gradient,
    directional,
    tangentPlane,
    secondTest,
    limitValue,
    limitDne,
    lagrange,
    doubleIntegral,
    tripleIntegral,
    polar,
  ])(rng);
}
