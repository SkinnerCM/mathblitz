import type { Rng } from "../rng";
import type { Problem, TierId } from "../types";
import { makeAlgebra1 } from "./algebra1";
import { makeAlgebra2 } from "./algebra2";
import { makeArithmetic, type ArithmeticOptions } from "./arithmetic";
import { makeCalculus } from "./calculus";
import { makeDifferentialEquations } from "./differentialEquations";
import { makeGeometry } from "./geometry";
import { makeLinearAlgebra } from "./linearAlgebra";
import { makeMultivariable } from "./multivariable";
import { makePreAlgebra } from "./preAlgebra";
import { makePrecalculus } from "./precalculus";
import { makeProbability } from "./probability";
import { makeRoots } from "./roots";
import { makeTrigonometry } from "./trigonometry";
import { makeVectorCalculus } from "./vectorCalculus";

export type { ArithmeticOptions, Op } from "./arithmetic";
export { validateArithmeticOptions, ADD_DIGIT_MAX, MUL_DIGIT_MAX, DIVIDEND_MIN, DIVIDEND_MAX } from "./arithmetic";

/** The next problem may match an earlier one. It may not match the one just shown. */
export function avoidRepeat<T extends { prompt: string }>(make: () => T, previousPrompt: string): T {
  let problem = make();
  if (!previousPrompt) return problem;
  for (let attempt = 0; attempt < 12 && problem.prompt === previousPrompt; attempt += 1) {
    problem = make();
  }
  return problem;
}

export function makeProblem(tierId: TierId, rng: Rng, options?: Partial<ArithmeticOptions>): Problem {
  switch (tierId) {
    case "arithmetic":
      return makeArithmetic(rng, options ?? {});
    case "roots":
      return makeRoots(rng);
    case "pre-algebra":
      return makePreAlgebra(rng);
    case "algebra-1":
      return makeAlgebra1(rng);
    case "algebra-2":
      return makeAlgebra2(rng);
    case "geometry":
      return makeGeometry(rng);
    case "trigonometry":
      return makeTrigonometry(rng);
    case "precalculus":
      return makePrecalculus(rng);
    case "calculus":
      return makeCalculus(rng);
    case "linear-algebra":
      return makeLinearAlgebra(rng);
    case "multivariable":
      return makeMultivariable(rng);
    case "vector-calculus":
      return makeVectorCalculus(rng);
    case "differential-equations":
      return makeDifferentialEquations(rng);
    case "probability":
      return makeProbability(rng);
    default: {
      const unknown: never = tierId;
      throw new Error(`Unknown tier ${String(unknown)}`);
    }
  }
}
