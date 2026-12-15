import type { Rng } from "../rng";
import type { Problem, TierId } from "../types";
import { makeAlgebra1 } from "./algebra1";
import { makeAlgebraicGeometry } from "./algebraicGeometry";
import { makeAlgebraicTopology } from "./algebraicTopology";
import { makeAlgebra2 } from "./algebra2";
import { makeArithmetic, type ArithmeticOptions } from "./arithmetic";
import { makeCalculus } from "./calculus";
import { makeCombinatorics } from "./combinatorics";
import { makeComplexAnalysis } from "./complexAnalysis";
import { makeDifferentialGeometry } from "./differentialGeometry";
import { makeDiscreteMath } from "./discreteMath";
import { makeDifferentialEquations } from "./differentialEquations";
import { makeGeometry } from "./geometry";
import { makeConvexOptimization } from "./convexOptimization";
import { makeDifferentialTopology } from "./differentialTopology";
import { makeGeneralTopology } from "./generalTopology";
import { makeGroups } from "./groups";
import { makeIntermediateLinearAlgebra } from "./intermediateLinearAlgebra";
import { makeLinearAlgebra } from "./linearAlgebra";
import { makeMatrixCalculus } from "./matrixCalculus";
import { makeMultivariable } from "./multivariable";
import { makeNumberFoundations } from "./numberFoundations";
import { makeNumberSets } from "./numberSets";
import { makePartialDifferentialEquations } from "./partialDifferentialEquations";
import { makePointSetTopology } from "./pointSetTopology";
import { makePreAlgebra } from "./preAlgebra";
import { makePrecalculus } from "./precalculus";
import { makeProbability } from "./probability";
import { makeQuantumMechanics } from "./quantumMechanics";
import { makeRealAnalysis } from "./realAnalysis";
import { makeRoots } from "./roots";
import { makeStatistics } from "./statistics";
import { makeStochasticProcesses } from "./stochasticProcesses";
import { makeTensorCalculus } from "./tensorCalculus";
import { makeTensors } from "./tensors";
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

export function makeProblem(tierId: TierId, rng: Rng, options?: Partial<ArithmeticOptions> & { solved?: number }): Problem {
  const solved = options?.solved ?? 0;
  switch (tierId) {
    case "arithmetic":
      return makeArithmetic(rng, options ?? {});
    case "number-foundations":
      return makeNumberFoundations(rng, solved);
    case "number-sets":
      return makeNumberSets(rng, solved);
    case "roots":
      return makeRoots(rng, solved);
    case "pre-algebra":
      return makePreAlgebra(rng);
    case "algebra-1":
      return makeAlgebra1(rng, solved);
    case "algebra-2":
      return makeAlgebra2(rng, solved);
    case "geometry":
      return makeGeometry(rng, solved);
    case "trigonometry":
      return makeTrigonometry(rng, solved);
    case "precalculus":
      return makePrecalculus(rng, solved);
    case "calculus":
      return makeCalculus(rng, solved);
    case "linear-algebra":
      return makeLinearAlgebra(rng, solved);
    case "multivariable":
      return makeMultivariable(rng);
    case "vector-calculus":
      return makeVectorCalculus(rng);
    case "differential-equations":
      return makeDifferentialEquations(rng, solved);
    case "probability":
      return makeProbability(rng);
    case "intermediate-linear-algebra":
      return makeIntermediateLinearAlgebra(rng, solved);
    case "convex-optimization":
      return makeConvexOptimization(rng, solved);
    case "statistics":
      return makeStatistics(rng, solved);
    case "stochastic-processes":
      return makeStochasticProcesses(rng, solved);
    case "tensors":
      return makeTensors(rng, solved);
    case "tensor-calculus":
      return makeTensorCalculus(rng, solved);
    case "matrix-calculus":
      return makeMatrixCalculus(rng, solved);
    case "point-set-topology":
      return makePointSetTopology(rng, solved);
    case "general-topology":
      return makeGeneralTopology(rng, solved);
    case "differential-topology":
      return makeDifferentialTopology(rng, solved);
    case "abstract-algebra-groups":
      return makeGroups(rng, solved);
    case "algebraic-geometry":
      return makeAlgebraicGeometry(rng, solved);
    case "quantum-mechanics":
      return makeQuantumMechanics(rng, solved);
    case "algebraic-topology":
      return makeAlgebraicTopology(rng, solved);
    case "real-analysis":
      return makeRealAnalysis(rng, solved);
    case "partial-differential-equations":
      return makePartialDifferentialEquations(rng, solved);
    case "combinatorics":
      return makeCombinatorics(rng, solved);
    case "discrete-math":
      return makeDiscreteMath(rng, solved);
    case "differential-geometry":
      return makeDifferentialGeometry(rng, solved);
    case "complex-analysis":
      return makeComplexAnalysis(rng, solved);
    default: {
      const unknown: never = tierId;
      throw new Error(`Unknown tier ${String(unknown)}`);
    }
  }
}
