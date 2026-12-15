import type { Rng } from "../rng";
import type { Problem } from "../types";
import { HINT_FRAC, HINT_INT, HINT_INTS, buildProblem } from "./format";
import { bandFor, type Band } from "./support";

const TIER = "quantum-mechanics" as const;

function ask(problem: Omit<Problem, "tierId" | "tolerance" | "visual">): Problem {
  return buildProblem({ tolerance: 0, ...problem, tierId: TIER });
}

function pair(left: number, right: number): [number, number] {
  return left <= right ? [left, right] : [right, left];
}

function pauliSign(left: string, right: string): number {
  if (left === right) return 0;
  const cycle = "xyz";
  const step = (cycle.indexOf(right) - cycle.indexOf(left) + 3) % 3;
  return step === 1 ? 1 : -1;
}

function state(rng: Rng, band: Band): Problem {
  if (band === "late") {
    const [x, y, z, norm] = rng.pick([
      [1, 2, 2, 3], [2, 3, 6, 7], [1, 4, 8, 9], [4, 4, 7, 9], [2, 4, 4, 6],
    ]);
    const coords = [x, y, z].map((value) => (rng.next() < 0.5 ? -value : value));
    if (rng.next() < 0.5) {
      return ask({
        prompt: `State. The vector is (${coords.join(", ")}). What is its norm?`,
        answer: norm,
        formatHint: HINT_INT,
        given: [...coords, norm],
        tex: "\\|v\\| = ?",
      });
    }
    const index = rng.int(0, 2);
    const sum = coords.reduce((total, value) => total + value * value, 0);
    return ask({
      prompt: `State. The vector is (${coords.join(", ")}). What is the probability of basis state ${index + 1}?`,
      answer: (coords[index] * coords[index]) / sum,
      formatHint: HINT_FRAC,
      given: [...coords, index + 1],
      tex: `P(${index + 1}) = ?`,
    });
  }
  if (rng.next() < 0.5) {
    const [x, y, norm] = rng.pick([
      [3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 12, 15], [0, 1, 1], [1, 0, 1],
    ]);
    const coords = [x, y].map((value) => (value === 0 || rng.next() < 0.5 ? value : -value));
    return ask({
      prompt: `State. The vector is (${coords.join(", ")}). What is its norm?`,
      answer: norm,
      formatHint: HINT_INT,
      given: [...coords, norm],
      tex: "\\|v\\| = ?",
    });
  }
  const [x, y] = rng.pick([[1, 0], [0, 1], [2, 0], [0, 3], [1, 1], [2, 2], [3, 3]]);
  const index = rng.int(0, 1);
  const sum = x * x + y * y;
  const coords = [x, y];
  return ask({
    prompt: `State. The vector is (${coords.join(", ")}). What is the probability of basis state ${index + 1}?`,
    answer: (coords[index] * coords[index]) / sum,
    formatHint: HINT_FRAC,
    given: [...coords, index + 1],
    tex: `P(${index + 1}) = ?`,
  });
}

function pauli(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const matrix = rng.pick([
      [0, 1, 1, 0],
      [1, 0, 0, -1],
    ]);
    return ask({
      prompt: `Pauli. The matrix has rows (${matrix[0]}, ${matrix[1]}) and (${matrix[2]}, ${matrix[3]}). It is a Pauli matrix, so its eigenvalues are opposites. What is the positive eigenvalue?`,
      answer: 1,
      formatHint: HINT_INT,
      given: matrix,
      tex: "\\lambda = ?",
    });
  }
  const names = ["x", "y", "z"] as const;
  const left = rng.pick(names);
  const right = rng.pick(names);
  const spin = band === "late" && rng.next() < 0.5;
  if (band === "late" && !spin && rng.next() < 0.5) {
    return ask({
      prompt: "Pauli. The spin operator is one half of sigma z. What is its positive eigenvalue?",
      answer: 1 / 2,
      formatHint: HINT_FRAC,
      given: [1, 2],
      tex: "\\lambda = ?",
    });
  }
  const scale = spin || band === "late" ? 1 : 2;
  const noun = scale === 1 ? "spin" : "sigma";
  return ask({
    prompt: `Pauli. The commutator of ${noun} ${left} with ${noun} ${right} equals c i times a ${scale === 1 ? "spin operator" : "Pauli matrix"}. What is c?`,
    answer: pauliSign(left, right) * scale,
    formatHint: HINT_INT,
    given: [left === "x" ? 1 : left === "y" ? 2 : 3, right === "x" ? 1 : right === "y" ? 2 : 3, scale],
    tex: "c = ?",
  });
}

function expectation(rng: Rng, band: Band): Problem {
  const a = band === "late" ? rng.int(1, 3) : rng.int(1, 3);
  const b = band === "early" ? rng.pick([0, a]) : band === "mid" ? a : rng.int(1, 4);
  const swap = band === "early" && b === 0 && rng.next() < 0.5;
  const first = swap ? b : a;
  const second = swap ? a : b;
  const e1 = rng.int(band === "late" ? -4 : -2, band === "early" ? 4 : 5);
  const e2 = rng.int(band === "late" ? -4 : -2, band === "early" ? 4 : 5);
  const sum = first * first + second * second;
  return ask({
    prompt: `Expectation. The state vector is (${first}, ${second}). The observable is diagonal with entries ${e1} and ${e2}. The expectation value divides the first entry times the square of the first amplitude, plus the second entry times the square of the second, by the sum of those squares. What is the expectation value?`,
    answer: (e1 * first * first + e2 * second * second) / sum,
    formatHint: HINT_FRAC,
    given: [first, second, e1, e2],
    tex: "\\langle A \\rangle = ?",
  });
}

function energy(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const e1 = rng.int(-2, 5);
    const e2 = rng.int(-2, 5);
    return ask({
      prompt: `Energy. The Hamiltonian has rows (${e1}, 0) and (0, ${e2}). Enter the eigenvalues, smaller first.`,
      answer: pair(e1, e2),
      formatHint: HINT_INTS,
      given: [e1, 0, 0, e2],
      tex: "\\lambda = ?",
    });
  }
  if (band === "mid") {
    const off = rng.int(1, 5);
    return ask({
      prompt: `Energy. The Hamiltonian has rows (0, ${off}) and (${off}, 0). The eigenvalues are ${off} and its negative. Enter them, smaller first.`,
      answer: [-off, off],
      formatHint: HINT_INTS,
      given: [0, off, off, 0],
      tex: "\\lambda = ?",
    });
  }
  const diagonal = rng.int(0, 4);
  const off = rng.int(1, 4);
  return ask({
    prompt: `Energy. The Hamiltonian has rows (${diagonal}, ${off}) and (${off}, ${diagonal}). The eigenvalues are the diagonal entry minus the off-diagonal entry, and the diagonal entry plus the off-diagonal entry. Enter them, smaller first.`,
    answer: pair(diagonal - off, diagonal + off),
    formatHint: HINT_INTS,
    given: [diagonal, off, off, diagonal],
    tex: "\\lambda = ?",
  });
}

function evolution(rng: Rng, band: Band): Problem {
  const time = band === "early" ? rng.pick(["0", "pi"]) : band === "mid" ? "pi/2" : "pi/4";
  const basis = rng.int(1, 2);
  const second = time === "pi/4" ? 1 / 2 : time === "pi/2" ? 1 : 0;
  return ask({
    prompt: `Evolution. Set hbar to 1 and let the Hamiltonian be sigma x. The state starts in the first basis state. The probability of the second basis state is 0 at time 0, 1/2 at time pi/4, 1 at time pi/2, and 0 at time pi. The first basis state gets the rest. The time is ${time}. What is the probability of basis state ${basis}?`,
    answer: basis === 2 ? second : 1 - second,
    formatHint: HINT_FRAC,
    given: [time === "0" ? 0 : time === "pi/4" ? 1 : time === "pi/2" ? 2 : 4, basis],
    tex: "P = ?",
  });
}

function spins(rng: Rng, band: Band): Problem {
  if (band === "early") {
    const first = rng.int(0, 1);
    const second = rng.int(0, 1);
    const left = rng.int(0, 1);
    const right = rng.int(0, 1);
    return ask({
      prompt: `Spins. The first spin is ${first} and the second spin is ${second}. What is the probability of measuring ${left}${right}?`,
      answer: first === left && second === right ? 1 : 0,
      formatHint: HINT_FRAC,
      given: [first, second, left, right],
      tex: "P = ?",
    });
  }
  if (band === "mid") {
    if (rng.next() < 0.5) {
      const outcome = rng.pick(["00", "01", "10", "11"]);
      return ask({
        prompt: `Spins. The state is an equal sum of 00 and 10. What is the probability of measuring ${outcome}?`,
        answer: outcome === "00" || outcome === "10" ? 1 / 2 : 0,
        formatHint: HINT_FRAC,
        given: [outcome === "00" ? 0 : outcome === "01" ? 1 : outcome === "10" ? 2 : 3],
        tex: "P = ?",
      });
    }
    const qubit = rng.int(1, 2);
    return ask({
      prompt: `Spins. The state is an equal sum of 00 and 10. What is the probability that qubit ${qubit} is 0?`,
      answer: qubit === 1 ? 1 / 2 : 1,
      formatHint: HINT_FRAC,
      given: [qubit],
      tex: "P = ?",
    });
  }
  const kind = rng.int(0, 2);
  if (kind === 0) {
    const outcome = rng.pick(["00", "01", "10", "11"]);
    return ask({
      prompt: `Spins. The state is an equal sum of 00 and 11. What is the probability of measuring ${outcome}?`,
      answer: outcome === "00" || outcome === "11" ? 1 / 2 : 0,
      formatHint: HINT_FRAC,
      given: [outcome === "00" ? 0 : outcome === "01" ? 1 : outcome === "10" ? 2 : 3],
      tex: "P = ?",
    });
  }
  if (kind === 1) {
    const bit = rng.int(0, 1);
    const other = rng.int(0, 1);
    return ask({
      prompt: `Spins. The state is an equal sum of 00 and 11. The first qubit was measured to be ${bit}. What is the probability that the second qubit is ${other}?`,
      answer: bit === other ? 1 : 0,
      formatHint: HINT_FRAC,
      given: [bit, other],
      tex: "P = ?",
    });
  }
  const outcome = rng.pick(["00", "01", "10", "11"]);
  return ask({
    prompt: `Spins. Each spin is an equal sum of 0 and 1. What is the probability of measuring ${outcome}?`,
    answer: 1 / 4,
    formatHint: HINT_FRAC,
    given: [1, 4],
    tex: "P = ?",
  });
}

export function makeQuantumMechanics(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  return rng.pick([state, pauli, expectation, energy, evolution, spins])(rng, band);
}
