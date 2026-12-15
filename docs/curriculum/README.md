# Math Blitz — advanced subject curriculum

Design documents for the subjects that come after Probability (level 14).
**Status: implemented.** Levels 15–21 are live tiers in
`web/src/state/progression.ts`, each with a generator in
`web/src/generators/` (`intermediateLinearAlgebra.ts`, `convexOptimization.ts`,
`statistics.ts`, `stochasticProcesses.ts`, `tensors.ts`, `tensorCalculus.ts`, `matrixCalculus.ts`, `pointSetTopology.ts`, `generalTopology.ts`, `differentialTopology.ts`,
`groups.ts`, `quantumMechanics.ts`, `algebraicTopology.ts`). The level 10 expansion is in `linearAlgebra.ts`. These docs remain
the design reference; where a generator and a doc disagree, fix whichever is
wrong rather than assuming the code is right.

## Subjects

| Level | Tier id | Subject | Doc | Points per correct | Clears to open next |
|---:|---|---|---|---:|---:|
| 15 | `intermediate-linear-algebra` | Intermediate linear algebra | [intermediate-linear-algebra.md](intermediate-linear-algebra.md) | 1,638,400 | 32 |
| 16 | `convex-optimization` | Convex optimization | [convex-optimization.md](convex-optimization.md) | 3,276,800 | 34 |
| 17 | `statistics` | Statistics | [statistics.md](statistics.md) | 6,553,600 | 36 |
| 18 | `tensors` | Tensors | [tensors.md](tensors.md) | 13,107,200 | 38 |
| 19 | `matrix-calculus` | Matrix calculus | [matrix-calculus.md](matrix-calculus.md) | 26,214,400 | 40 |
| 20 | `point-set-topology` | Point-set topology | [point-set-topology.md](point-set-topology.md) | 52,428,800 | 42 |
| 21 | `abstract-algebra-groups` | Abstract algebra: groups | [abstract-algebra-groups.md](abstract-algebra-groups.md) | 104,857,600 | none (last tier) |

The table above is the original sketch. On the live ladder, statistics is level 23 and [stochastic-processes.md](stochastic-processes.md) is level 24, after statistics. Tensors is level 25 and [tensor-calculus.md](tensor-calculus.md) is level 26, inserted before matrix calculus, which is now level 27. Point-set topology is level 28. [general-topology.md](general-topology.md) is level 29 and [differential-topology.md](differential-topology.md) is level 30, both after point-set topology. Groups is level 31. [algebraic-geometry.md](algebraic-geometry.md) is level 32, after groups. [quantum-mechanics.md](quantum-mechanics.md) is level 33, after algebraic geometry. [algebraic-topology.md](algebraic-topology.md) is level 34, after quantum mechanics. [real-analysis.md](real-analysis.md) is level 35, after algebraic topology. [partial-differential-equations.md](partial-differential-equations.md) is level 36, after real analysis.

Levels 15–19 are the five subjects named in `.mc_task.md`. Grok Build wrote
them, and the huddle on task 1075 agreed the plan. Levels 20 (point-set
topology) and 21 (groups) are PM fold-ins. Grok Build rewrote each in the same
format, and claude_code accepted both. Codex posted REVIEWER_UNAVAILABLE on both
because they are outside `.mc_task.md`.

### Level 10 expansion (no new tier)

[linear-algebra-expansion.md](linear-algebra-expansion.md) adds computational
question types to the **existing** `linear-algebra` tier (level 10). The new
types are:

- 2×2 and 3×3 products
- 3×3 determinants
- 2×2 inverses (only when det ≠ 0)
- RREF
- null vectors
- 2×2 eigenvalues

It adds no tier id. Level 10 stays at 51,200 points per correct answer and 22
clears. The four shipped question types stay, at about half the early-band mix.
This is also a PM fold-in: Grok Build rewrote it, claude_code accepted it, and
Codex posted REVIEWER_UNAVAILABLE.

Dependency: with this expansion adopted, 2×2 eigenvalues are taught at level 10,
and Intermediate linear algebra (level 15) starts at eigenvectors.
`intermediate-linear-algebra.md` keeps a restore path. If the expansion is
dropped, its characteristic-polynomial drill comes back. Dropping the expansion
therefore means deleting that file and this section, then following the restore
note in the level-15 doc.

### Where the numbers come from

Values come from `web/src/state/progression.ts`:
`pointsFor(level) = 100 * 2^(level-1)` and
`clearsToAdvance(level) = 4 + 2*(level-1)` for level 2 and up. Both cap at the
length of `TOPIC_BASE`, so they hold only once the new tiers are appended to it.

The new tiers are appended after Probability instead of being inserted after
Linear Algebra. Both formulas use a tier's position, so inserting five tiers at
level 11 would multiply the points on Multivariable, Vector Calculus,
Differential Equations and Probability by 32 and raise their clear counts.
Appending leaves every shipped gate unchanged. Each doc names its conceptual
prerequisites separately from the chain gate.

**Score inflation note.** Per-answer points pass 10⁷ at level 18 and 10⁸ at
level 21. This is a display and storage consideration for whoever implements
these tiers. JavaScript numbers stay exact up to 2⁵³ ≈ 9×10¹⁵, so correctness is
not at risk. The HUD may need compact formatting such as `26.2M`.

## Shared conventions

These apply to every doc in this folder. A doc only restates one when it
departs from it.

### Answer shapes

Only the shapes `Problem` already supports (`web/src/types.ts`):

- a number (`answer: number`, with `tolerance`)
- a list of numbers (`answer: number[]`, entered comma-separated in the stated order)
- a matrix or column vector (`matrix: number[][]`, an n×1 shape for a vector).
  The player types the shape, with each side 1 to 4, and fills a grid that
  accepts **integers only** (`main.ts` checks each cell, then `gradeMatrix`
  compares exactly). A matrix with fraction entries must instead be asked as
  one entry, or scaled to an integer matrix such as an adjugate.
- a choice from a list (`choice: ChoiceSpec`): used for every proof-flavored
  or yes/no item ("which statement follows", convex / concave / neither,
  reject / fail to reject)

No free-form proofs.

### Answers that are unique only up to scale

Null-space basis vectors, eigenvectors, Gram-Schmidt directions and spectral
eigenvectors are correct at **any nonzero scalar multiple**: `[-1, 2]` and
`[1, -2]` are the same answer. Docs mark such items **"up to nonzero scalar"**.

The checker (`web/src/check.ts`) supports this opt-in through
`Problem.upTo`. A problem without the flag is still graded exactly.

- **`upTo: "nonzero-scale"`** (one vector): divide expected and given by their
  first nonzero entry, then compare entrywise. Rejects the zero vector and a
  length mismatch. Works for a comma list and an n×1 grid. Use it only when the
  answer is a single vector, never for several vectors entered as one list.
- **`upTo: "same-span"`** (a basis of k vectors; set `spanOf` to the vector
  length for a flat list): accepted if there are exactly k given vectors, they
  are linearly independent, and `rank([expected | given]) == k`.

Normalized (unit) vectors are only defined up to sign, so do not flag them. Ask
for an unnormalized direction or a single coordinate instead.

### Decimals and tolerance

Integer and fraction answers are exact (`tolerance: 0`). For any decimal answer
the `formatHint` states the rounding (`Round half up to 2 decimals.`) and the
tolerance is half of the last displayed unit (0.005 for two places). Prompts choose numbers that keep
the arithmetic doable by hand.

### Critical values (Statistics)

Every z, t, χ² or F critical value a question needs appears in the prompt.
Players never need a table.

### Difficulty bands

Each subject is one tier with three bands on that tier's solved count:
**early** (under 8), **mid** (8–19), **late** (20 and up).

`makeProblem(tierId, rng, { solved })` receives that tier's solved count from
`main.ts`; `bandFor` in `generators/support.ts` maps it to a band. A missing
count is the early band.

### Layout (Matrix calculus)

Denominator layout: the gradient of a scalar with respect to a column vector
is a column vector. Stated once in the matrix calculus doc.
