# Partial Differential Equations

Live Math Blitz subject. The generator is `web/src/generators/partialDifferentialEquations.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `partial-differential-equations` |
| Level | 36 |
| Title | Partial Differential Equations |
| Summary line | Classification, Laplace sine coefficients, heat decay, wave frequencies, and separation constants. |
| Chain predecessor | Real analysis (level 35) |
| Chain successor | None. This is the last tier. |
| Points per correct answer | 3,435,973,836,800 |
| Clears to open the next tier | None |
| `minScore` to open this tier | 240,518,168,580,600 |

`pointsFor(36) = 100 * 2^35`. The gate is 72 correct real-analysis answers and `highWater` at least 240,518,168,580,600.

Real analysis stays at level 35. The four subjects do not move. The subject is web-only. The CLI menu stays 1 through 9. There is no finite-difference method.

## Frame

Deterministic integer checks and one three-way type choice. No proofs and no card visual.

In scope: the sign of B^2 - 4AC for A u_xx + B u_xy + C u_yy = 0; a Fourier sine coefficient on the top of a rectangle, or that sine's value halfway across the top; the time-zero temperature of a sine on a bar of length pi, or the decay rate k n^2 of mode n; the angular frequency of a string of length pi; and the separation constant of a heat-equation product, or a yes/no check that the product solves u_t = u_xx.

Out of scope: a written proof, a finite-difference scheme, and a floating-point answer.

## How answers are graded

An integer, or elliptic, parabolic, or hyperbolic (letters e, p, and h). The separation check is yes or no (letters y and n). Tolerance 0. `given[]` holds the integers a test needs to recompute the answer.

## Topic progression

1. Early: classification, one Laplace sine coefficient, and the time-zero temperature of a heat mode.
2. Middle: a Laplace coefficient in a sum of two sines, the fundamental wave frequency, and a separation constant.
3. Late: classification, the halfway Laplace value, a heat decay rate, a wave mode frequency, and a yes/no separation check.

## Worked examples

Classification. The equation is u_xx + u_yy = 0. Is it elliptic, parabolic, or hyperbolic?

Work: B^2 - 4AC = -4, which is negative.

Answer: `elliptic`

Laplace. The top side is 3 sin(pi x / L) and the other sides are 0. What is the Fourier sine coefficient of sin(pi x / L)?

Answer: `3`

Heat. A bar of length pi has diffusion constant 2 and ends held at 0. Mode 3 decays like e to the -r t. What is r?

Work: 2 * 3^2 = 18.

Answer: `18`

Wave. A string of length pi has wave speed 4 and fixed ends. What is the fundamental angular frequency?

Answer: `4`

Separation. A product solution of u_t = u_xx uses sin(2 x) for the spatial factor. What is the positive separation constant?

Answer: `4`
