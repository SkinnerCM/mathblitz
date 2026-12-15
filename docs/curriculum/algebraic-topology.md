# Algebraic Topology

Live Math Blitz subject. The generator is `web/src/generators/algebraicTopology.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `algebraic-topology` |
| Level | 34 |
| Title | Algebraic Topology |
| Summary line | Homology Betti numbers and torsion, Euler characteristic, boundary image and kernel ranks, free fundamental-group rank, Jones values, and covering-sheet counts. |
| Chain predecessor | Quantum mechanics (level 33) |
| Chain successor | Real analysis (level 35) |
| Points per correct answer | 858,993,459,200 |
| Clears to open the next tier | 70 |
| `minScore` to open this tier | 56,693,568,311,800 |

`pointsFor(34) = 100 * 2^33`. The gate is 68 correct quantum-mechanics answers and `highWater` at least 56,693,568,311,800. Real analysis opens after 70 correct answers on this tier.

Quantum mechanics stays on finite-dimensional matrix mechanics. This subject is computational algebraic topology. There is no fractional level. It is web-only.

## Frame

Deterministic checks on named complexes, cell counts, and small boundary matrices. No proofs.

In scope: Betti numbers of a wedge of spheres, a torus, and the real projective plane, including the torsion order of the first homology of the real projective plane; the Euler characteristic as an alternating sum of cell counts or Betti numbers; the image rank and kernel rank of an already reduced boundary matrix; the rank of the free fundamental group of a wedge of circles; the Jones polynomial of the unknot and of the trefoil at `t = 1` or `t = -1`; and the number of sheets of a covering read from an angle multiplier or from vertex counts.

Out of scope: proof questions, spectral sequences, and any graded complex number.

## How answers are graded

An integer, or a short list of integers in the order asked. Tolerance 0.

`given[]` holds the same integers the prompt prints, in the order a test needs to recompute the answer. No card visual. The prompt states the rule for that item, and the player evaluates it.

## Topic progression

1. Betti numbers from cell counts when every boundary is zero. The real projective plane comes last: positive Betti numbers are 0, and the first homology is cyclic of order 2.
2. Euler characteristic of three counts, then four, then three again. Cell counts and Betti numbers use the same alternating sum.
3. Image rank and kernel rank of a reduced boundary matrix. One row, then two, then two or three.
4. Rank of the free fundamental group of a wedge of circles. The rank is the number of circles.
5. Jones polynomial. The unknot is 1 at either sample. The trefoil `t + t^3 - t^4` is 1 at `t = 1` and -3 at `t = -1`.
6. Sheets of a covering. An angle multiplier, then a ratio of vertex counts, then the same ratio with matching edge counts.

## Question types and examples

### Homology

**Type.** Cell counts. Bands: early and middle, and also the last band.

Prompt: Homology. A wedge of 3 circles has cells by dimension, starting at dimension 0. The counts are 1, 3. Every boundary is the zero map, so each Betti number equals the cell count in that dimension. What is b1?

Answer: `3`

The torus uses counts 1, 2, 1. A middle-band item may ask for the list, entered from b0 onward.

**Type.** Real projective plane. Band: last.

Prompt: Homology. The space is the real projective plane. The first homology group is cyclic of order m. What is m?

Answer: `2`

A Betti-number item on the same space answers 1 for b0 and 0 for b1 or b2.

### Euler

**Type.** Alternating sum. Every band.

Prompt: Euler. The cell counts, starting at dimension 0, are 4, 6, 1. What is the Euler characteristic?

Work: 4 - 6 + 1 = -1.

Answer: `-1`

The middle band prints four numbers. Betti numbers use the same sum. The dimension-0 count is at least 1, so the data is a nonempty space.

### Boundary

**Type.** Rank. Every band.

Prompt: Boundary. The boundary matrix is already reduced, so the image rank is the number of nonzero rows and the kernel rank is the column count minus the image rank. The rows are (1, 0) and (0, -1). What is the kernel rank?

Work: two nonzero rows and two columns, so the kernel rank is 0.

Answer: `0`

### Fundamental

**Type.** Free rank. Every band.

Prompt: Fundamental. The number of circles in the wedge is 4. The fundamental group is free on that many generators. What is the rank?

Answer: `4`

### Jones

**Type.** Evaluation at a root of unity. Every band.

Prompt: Jones. The trefoil has Jones polynomial t + t^3 - t^4. The value of t is -1, a root of unity. What is the value?

Work: -1 + (-1)^3 - (-1)^4 = -3.

Answer: `-3`

The unknot has polynomial 1, so the value is 1 at both sample points. The middle band evaluates the trefoil at t = 1.

### Covering

**Type.** Sheet count. Every band.

Prompt: Covering. The base vertex count is 2. The cover vertex count is 6. How many sheets does the covering have?

Answer: `3`

The first band multiplies angles by n and asks for n. The last band also prints matching edge counts.
