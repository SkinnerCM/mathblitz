# Real Analysis

Live Math Blitz subject. The generator is `web/src/generators/realAnalysis.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `real-analysis` |
| Level | 35 |
| Title | Real Analysis |
| Summary line | Countability of the integers, rationals, and algebraic numbers, diagonal listings, bijections, power sets, and equinumerous finite sets. |
| Chain predecessor | Algebraic topology (level 34) |
| Chain successor | Partial differential equations (level 36) |
| Points per correct answer | 1,717,986,918,400 |
| Clears to open the next tier | 72 |
| `minScore` to open this tier | 116,823,110,455,800 |

`pointsFor(35) = 100 * 2^34`. The gate is 70 correct algebraic-topology answers and `highWater` at least 116,823,110,455,800. Partial differential equations open after 72 correct answers on this tier.

Algebraic topology stays at level 34. The four subjects do not move. The subject is web-only. The CLI menu stays 1 through 9.

## Frame

Deterministic yes/no checks and one integer comparison. No proofs and no card visual. No answer is infinity.

In scope: whether the integers, the rationals, and the algebraic numbers are countable; whether a listed decimal candidate differs from every listed expansion; whether a bijection exists between the natural numbers and the integers, between (0, 1) and the real numbers, or between two finite sets; the power-set size 2^n compared with n; and whether two finite sets are equinumerous when injections run both ways.

Out of scope: a written proof, an infinite cardinal as a typed answer, and the numerical-analysis playlist.

## How answers are graded

Yes or no, letters y and n. The power-set question asks for two integers: the number of subsets, then the number of elements. Tolerance 0. `given[]` holds the integers a test needs to recompute the answer.

## Topic progression

1. Early: countability of the integers or the rationals, a bijection between the natural numbers and the integers or between two small finite sets, and a power set of at most 3 elements.
2. Middle: countability of the algebraic numbers or the reals, a diagonal listing, and equinumerous finite sets.
3. Late: all five questions, with longer listings and larger finite sets.

## Worked examples

Countability. Is the set of rational numbers countable?

Answer: `yes`

Diagonal. The listed expansions are 0.12, 0.34. The candidate is 0.25. Does the candidate differ from every listed entry?

Work: 2 differs from 1, and 5 differs from 4, so the candidate matches neither listing.

Answer: `yes`

Bijection. Does a bijection exist between the natural numbers and the integers?

Answer: `yes`

Power set. A finite set has 3 elements. Enter the number of subsets, then the number of elements.

Work: 2^3 = 8, and the set has 3 elements. 8 is greater than 3.

Answer: `8, 3`

Equinumerous. There is an injection from a set of 2 elements to a set of 2 elements, and an injection back. Are the sets equinumerous?

Answer: `yes`
