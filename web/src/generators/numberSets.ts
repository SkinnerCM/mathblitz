import type { Rng } from "../rng";
import type { ChoiceSpec, Problem } from "../types";
import { buildProblem } from "./format";
import { bandFor, card } from "./support";

type SetName = "natural" | "whole" | "integer" | "rational" | "irrational" | "complex";

const SET_CHOICE: ChoiceSpec = {
  correct: "natural",
  options: [
    { token: "natural", label: "natural", letter: "n" },
    { token: "whole", label: "whole", letter: "w" },
    { token: "integer", label: "integer", letter: "z" },
    { token: "rational", label: "rational", letter: "q" },
    { token: "irrational", label: "irrational", letter: "j" },
    { token: "real", label: "real", letter: "r" },
    { token: "complex", label: "complex", letter: "c" },
  ],
};

const HINT =
  "Choose natural (n), whole (w), integer (z), rational (q), irrational (j), real (r), or complex (c).";

function classify(correct: SetName): ChoiceSpec {
  return { ...SET_CHOICE, correct };
}

function ask(shown: string, tex: string, correct: SetName, given: readonly number[], line: string): Problem {
  return buildProblem({
    tierId: "number-sets",
    prompt: `Smallest set. Which is the smallest set that contains ${shown}?`,
    answer: [],
    tolerance: 0,
    formatHint: HINT,
    choice: classify(correct),
    given,
    tex: `${tex}\n\\text{smallest set} = ?`,
    visual: card("number sets", [line]),
  });
}

function complexPlain(re: number, im: number): string {
  if (im === 0) return String(re);
  const tail = Math.abs(im) === 1 ? "i" : `${Math.abs(im)}i`;
  if (re === 0) return im < 0 ? `-${tail}` : tail;
  return `${re} ${im < 0 ? "-" : "+"} ${tail}`;
}

function natural(rng: Rng): Problem {
  const n = rng.int(1, 12);
  return ask(String(n), String(n), "natural", [0, n], String(n));
}

function zero(_rng: Rng): Problem {
  return ask("0", "0", "whole", [1], "0");
}

function negative(rng: Rng): Problem {
  const n = rng.pick([5, 7, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12]);
  return ask(String(-n), String(-n), "integer", [2, n], String(-n));
}

function radicalIrrational(rng: Rng): Problem {
  const n = rng.pick([2, 3, 5, 6, 7, 8, 10, 11, 12, 13]);
  return ask(`√${n}`, `\\sqrt{${n}}`, "irrational", [3, n], `√${n}`);
}

function radicalPerfect(rng: Rng): Problem {
  const k = rng.int(0, 6);
  const correct: SetName = k === 0 ? "whole" : "natural";
  return ask(`the number √${k * k}`, `\\sqrt{${k * k}}`, correct, [4, k], `√${k * k}`);
}

function repeating(rng: Rng, includeNine: boolean): Problem {
  const digit = includeNine ? rng.int(1, 9) : rng.int(1, 8);
  const shown = `0.${String(digit).repeat(3)}... with ${digit} repeating`;
  const correct: SetName = digit === 9 ? "natural" : "rational";
  return ask(shown, `0.\\overline{${digit}}`, correct, [5, digit], `0.${String(digit).repeat(3)}...`);
}

function fraction(rng: Rng): Problem {
  const den = rng.pick([2, 3, 4, 5, 6, 7, 8]);
  let num = rng.int(1, 9);
  if (num % den === 0) num = 1;
  const value = (rng.int(0, 1) === 0 ? 1 : -1) * num;
  return ask(`${value}/${den}`, `\\frac{${value}}{${den}}`, "rational", [6, value, den], `${value}/${den}`);
}

function twentyTwoSevenths(_rng: Rng): Problem {
  return ask("22/7", "\\frac{22}{7}", "rational", [6, 22, 7], "22/7");
}

function namedIrrational(rng: Rng): Problem {
  const code = rng.int(0, 2);
  const row = [
    { plain: "π", tex: "\\pi" },
    { plain: "e", tex: "e" },
    { plain: "π/2", tex: "\\frac{\\pi}{2}" },
  ][code]!;
  return ask(row.plain, row.tex, "irrational", [7, code], row.plain);
}

function nonReal(rng: Rng): Problem {
  const re = rng.int(-4, 4);
  let im = rng.int(-4, 4);
  if (im === 0) im = rng.int(0, 1) === 0 ? 1 : -1;
  const plain = complexPlain(re, im);
  return ask(plain, plain, "complex", [8, re, im], plain);
}

export function makeNumberSets(rng: Rng, solved = 0): Problem {
  const band = bandFor(solved);
  if (band === "early") return rng.pick([natural, zero, negative, radicalIrrational])(rng);
  if (band === "mid") {
    return rng.pick([
      natural,
      negative,
      radicalIrrational,
      radicalPerfect,
      (draw: Rng) => repeating(draw, false),
      fraction,
      namedIrrational,
    ])(rng);
  }
  return rng.pick([
    negative,
    radicalIrrational,
    radicalPerfect,
    (draw: Rng) => repeating(draw, true),
    fraction,
    twentyTwoSevenths,
    namedIrrational,
    nonReal,
  ])(rng);
}
