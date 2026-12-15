# Algebraic Geometry

Live Math Blitz subject. The generator is `web/src/generators/algebraicGeometry.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `algebraic-geometry` |
| Level | 32 |
| Title | Algebraic Geometry |
| Summary line | Points on curves, degree, ideal membership, Bezout counts, and singular points. |
| Chain predecessor | Abstract algebra: groups (level 31) |
| Chain successor | Quantum mechanics (level 33) |
| Points per correct answer | 214,748,364,800 |
| Clears to open the next tier | 66 |
| `minScore` to open this tier | 13,314,398,622,200 |

`pointsFor(32) = 100 * 2^31`. The gate is 64 correct group answers and `highWater` at least 13,314,398,622,200.

## Frame

Deterministic checks on plane curves and principal ideals. No proofs.

In scope: whether an integer point lies on a printed curve, the total degree of a polynomial of degree at most 4, membership of a polynomial of degree at most 2 in a principal ideal, the Bezout count m n, and the singular points of a node, a cusp, or a shifted cusp.

Out of scope: projective coordinates as a calculation the player must invent, Groebner bases for ideals with more than one generator, and any proof.

## How answers are graded

Yes or no uses yes (y) or no (n). A degree, a Bezout count, or a singular-point count is an integer with tolerance 0. A singular point is two integers, x then y.

No card visual. The prompt states the rule used for that item.

## Question types

1. **On the curve.** First band: y = x^2. Middle band: y^2 = x^3 - x. Last band: x^2 + y^2 = a printed whole number.
2. **Degree.** The total degree is the largest sum of the powers in one term. Later bands add lower terms that do not change it.
3. **Ideal.** First band: a monomial is in (x^a y^b) when its powers are at least a and b. Middle band: a polynomial is in (x - a) when substituting that root gives the zero polynomial. Last band: a polynomial is in (y - x) when substituting y = x gives the zero polynomial. Every polynomial has degree at most 2.
4. **Bezout.** Two plane curves of degrees m and n, with no common component, meet in m n points counting multiplicity and points at infinity. The player reads m and n from the equations.
5. **Singular.** A singular point lies on the curve and both partial derivatives vanish. y = x^2 has none. y^2 = x^2 has one. y^2 = x^3 has the point (0, 0). A shifted cusp (y - b)^2 = (x - a)^3 has the point (a, b).

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Parabola point, a short degree, a monomial ideal, two lines or a line and a parabola, a smooth curve or a node. |
| Mid | 8–19 | The curve y^2 = x^3 - x, a mixed degree, the ideal (x - a), a conic, the cusp at the origin. |
| Late | 20 and above | A circle, a degree-4 polynomial, the ideal (y - x), a cubic and a conic, a shifted cusp. |

## Progression fit

Opens after 62 correct group answers and `highWater` ≥ 6,442,450,948,600. Each correct answer adds 107,374,182,400 and one solve. Each wrong answer subtracts 107,374,182,400. Nothing opens after this tier. A save that already has a later topic is unchanged, because this tier is last. The grandfather still opens it when groups has a solve.

## Non-overlap

- Not a group table, a coset, or an order. Those stay on groups.
- Not a calculus derivative drill. A singular item asks for the point where both partials vanish on a printed curve.
