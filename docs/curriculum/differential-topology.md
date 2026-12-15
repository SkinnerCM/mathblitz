# Differential Topology

Live Math Blitz subject. The generator is `web/src/generators/differentialTopology.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `differential-topology` |
| Level | 30 |
| Title | Differential Topology |
| Summary line | Tangent vectors, Hessian critical points, height functions, regularity, degree, and zeros of vector fields. |
| Chain predecessor | General topology (level 29) |
| Chain successor | Abstract algebra: groups (level 31) |
| Points per correct answer | 53,687,091,200 |
| Clears to open the next tier | 62 |
| `minScore` to open this tier | 3,113,851,294,200 |

`pointsFor(30) = 100 * 2^29`. `clearsToAdvance(30) = 62`. The gate is 60 correct general-topology answers and `highWater` at least 3,113,851,294,200.

## Frame

Computational checks on curves, surfaces, and maps. No proofs.

In scope: one component of a tangent vector of a parametrized surface, the Hessian test at a printed critical point, the number of critical points of a height function, the strongest regularity label among smooth, C1, and continuous, the degree of a circle map, and the number of zeros of a vector field on the line or the plane.

Out of scope: transversality proofs, cobordism, and the open-set questions on the topology tiers before this one.

## How answers are graded

A count or a component is an integer with tolerance 0. A critical point is min (i), max (a), or saddle (s). Regularity is smooth (s), C1 (d), or continuous (c), and the player picks the strongest label that applies.

No card visual.

## Question types

1. **Tangent.** First band: r(u, v) = (a u, b v, 0), and the first component of the u derivative is a. Middle band: r(u, v) = (u, v, u v), and the third component is the other variable. Last band: r(u, v) = (u, v, c u^2), and the third component of the u derivative is 2 c u.
2. **Critical point.** The prompt gives f xx, f yy, and f xy. The determinant is f xx times f yy minus f xy squared. Positive determinant and positive f xx is a min. Positive determinant and negative f xx is a max. Negative determinant is a saddle.
3. **Height.** The derivative cos t on the circle has 2 zeros in one turn. sin p on the sphere has 2 zeros from 0 to pi. cos t + cos s on the torus has 4 critical points.
4. **Regularity.** x^2 is smooth. The absolute value is only continuous. x times the absolute value of x is C1. The same three labels apply to a map into the plane.
5. **Degree.** The circle map t to k t has degree k. The degree of a composition is the product of the degrees.
6. **Vector field.** A nonzero constant on the line has no zero. A line with nonzero slope has one. A quadratic has 0, 1, or 2 distinct real zeros. On the plane, a constant first component has no zero, and F = (x - a, y - b) has one.

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Linear tangent, same-sign Hessian, circle height, polynomial or absolute value, positive degree, line field. |
| Mid | 8–19 | Product surface, opposite-sign Hessian, sphere height, x times absolute value, negative degree, quadratic field. |
| Late | 20 and above | Squared height on the surface, a Hessian with a cross term, torus height, a map into the plane, degree of a composition, a field on the plane. |

## Progression fit

Opens after 58 correct general-topology answers and `highWater` ≥ 1,503,238,558,200. Each correct answer adds 26,843,545,600 and one solve. Each wrong answer subtracts 26,843,545,600. Groups opens after 60 correct answers here. A save that already solved groups opens this tier through the existing grandfather.

## Non-overlap

- Not a separation axiom or a product of finite spaces. Those stay on general topology.
- Not an ordinary derivative drill from the calculus tier. A tangent item names a parametrized surface, and a height item names the circle, the sphere, or the torus.
