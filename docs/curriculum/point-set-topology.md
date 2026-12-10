# Point-set topology

Strategy for a future Math Blitz subject. Lesson design only. No generator and no grader change.

The player may have seen no topology. Every item is a check on a concrete set. Nothing asks for a written proof.

Two settings carry the subject. The real line, where an interval can be pictured. And a finite space on {1, 2, 3}, where a topology is a short list of subsets and every axiom is a finite check.

A subset of {1, 2, 3} is entered as its members in increasing order. `1, 2` means {1, 2}. That list is unique on the current grader. An empty answer is never required: if the interior would be empty, the item is a yes/no choice instead.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `point-set-topology` |
| Level | 20 |
| Title | Point-set topology |
| Summary line | Open sets, continuity, and intuitive compactness. |
| Chain predecessor | Matrix calculus (level 19) |
| Chain successor | Abstract algebra: groups (level 21) |
| Points per correct answer | 52,428,800 |
| Clears to open a next tier | 42, which opens abstract algebra: groups. |
| `minScore` to open this tier | 1,992,294,600 |

`pointsFor(20) = 100 * 2^19`. With this tier appended, `clearsToAdvance(19) = 40`, so matrix calculus must be solved 40 times, and `highWater` must reach 1,992,294,600. Those formulas are unchanged. This tier does not rescale levels 1–19.

Conceptual prerequisites are light, and they are not the chain gate: intervals, the idea of a function, and the ε in a calculus limit. The subject does not use linear algebra, tensors, or matrix calculus.

## How answers are graded

A number, an increasing list of numbers, or a `ChoiceSpec`. Tolerance 0 except where a prompt says otherwise. These items do not need the scalar-multiple grader.

Hints already used by the game, plus two local ones:

- `Enter an integer.`
- `Enter an integer or a fraction such as 3/4.`
- `Enter integers separated by a comma, in increasing order.`
- `Enter open (o), closed (c), both (b), or neither (n).`
- `Enter yes (y) or no (n).`

**Implementation note.** Bands use this tier's solved count. `makeProblem` does not receive that count today.

## Topic progression

1. Open and closed subsets of the real line. An interval, a single point, the whole line, then a union that is neither.
2. Neighborhoods. The largest ε that fits, then boundary points, then one closure and one interior.
3. A topology on {1, 2, 3}: the axioms as a yes/no, the one missing set, then closure and interior inside that space.
4. Continuity means the preimage of every open set is open. A linear preimage, a square preimage, a step function, then one finite-space map.
5. Connectedness, by counting pieces a person can see, then one intermediate-value yes/no, then one finite space that is connected even though the picture is just two points.
6. Compactness, by the closed-and-bounded test on the line, one maximum on a closed interval, and one open cover with no finite subcover.

## Question types and examples

### Open and closed sets

On the line, a set is open when every one of its points has a little open interval still inside the set. It is closed when it contains its boundary. The whole line and the empty set are both. A half-open interval is neither.

**Type.** An open interval. Band: early. Choice.

Prompt: Is (2, 7) open, closed, both, or neither?

formatHint: `Enter open (o), closed (c), both (b), or neither (n).`

Choice: correct token `open`, letter o. Options: `open` (o), `closed` (c), `both` (b), `neither` (n).

**Type.** A closed interval. Band: early. Same choice list.

Prompt: Is [2, 5] open, closed, both, or neither?

Choice: correct token `closed`.

**Type.** Half-open. Band: early.

Prompt: Is [0, 1) open, closed, both, or neither?

Choice: correct token `neither`. The left end is included and the right end is not.

**Type.** A single point, and the whole line. Band: mid.

Prompt: Is the set whose only member is 3 open, closed, both, or neither?

Choice: correct token `closed`. A companion prompt, "Is the whole real line open, closed, both, or neither?", has correct token `both`.

**Type.** A union that adds a far point. Band: late.

Prompt: Is (0, 1) ∪ {5} open, closed, both, or neither?

Choice: correct token `neither`. (0, 1) is open, but 5 is an extra point whose every neighborhood leaves the set. The set also misses the ends 0 and 1, so it is not closed.

### Neighborhoods, interior, closure, boundary

The largest ε such that (x − ε, x + ε) sits inside (a, b) is the smaller of x − a and b − x.

**Type.** Largest ε. Band: early.

Prompt: What is the largest ε such that (3 − ε, 3 + ε) is contained in (2, 7)?

Work: the distance to 2 is 1 and the distance to 7 is 4. The largest ε is 1.

Answer: `1`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** A fraction ε. Band: early.

Prompt: What is the largest ε such that (13/2 − ε, 13/2 + ε) is contained in (2, 7)?

Work: 13/2 is 6.5. The distance to 7 is 1/2. The distance to 2 is 9/2. The largest ε is 1/2.

Answer: `1/2`

Tolerance: 0

formatHint: `Enter an integer or a fraction such as 3/4.`

**Type.** Boundary points. Band: mid.

Prompt: List the boundary points of [0, 2) ∪ (2, 5], in increasing order.

The set misses 2, and every neighborhood of 2 meets the set and meets the complement. The ends 0 and 5 are included and are also boundary points.

Answer: `0, 2, 5`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

**Type.** An isolated point of a closure. Band: mid.

Prompt: The closure of (1, 4) ∪ {6} adds the ends of the interval and keeps 6. Which of those points is isolated?

Answer: `6`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Interior as the open interval it fills. Band: late.

Prompt: The interior of [0, 2] ∪ {3} is an open interval (a, b). Enter a, b.

{3} contributes nothing to the interior. The interior is (0, 2).

Answer: `0, 2`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

### Finite topologies

X = {1, 2, 3} unless the prompt says otherwise. A topology contains the empty set and X, and it is closed under unions and under intersections. On three points those are finite checks.

**Type.** A chain is a topology. Band: early. Choice.

Prompt: Is {∅, {1}, {1, 2}, X} a topology on {1, 2, 3}?

The sets are nested, so unions and intersections stay on the list.

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `yes`, letter y. Option `no`, letter n.

**Type.** A missing union. Band: early. Choice.

Prompt: Is {∅, {1}, {2}, X} a topology on {1, 2, 3}?

{1} ∪ {2} = {1, 2} is not on the list.

Choice: correct token `no`.

**Type.** The set that repairs it. Band: mid.

Prompt: {∅, {1}, {2}, X} is not a topology. Which single set must be added? Enter its members in increasing order.

Answer: `1, 2`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

**Type.** Closure in the chain topology. Band: mid.

Let τ = {∅, {1}, {1, 2}, X}. The closed sets are the complements: X, {2, 3}, {3}, and ∅.

Prompt: In that topology, what is the closure of {2}? Enter the members in increasing order.

The smallest closed set that contains 2 is {2, 3}.

Answer: `2, 3`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

**Type.** Interior. Band: late.

Prompt: In the same topology, what is the interior of {1, 3}? Enter its members in increasing order.

The open sets inside {1, 3} are ∅ and {1}. The interior is {1}.

Answer: `1`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** A missing intersection on four points. Band: late.

X = {1, 2, 3, 4}. The list {∅, {1, 2}, {2, 3}, {1, 2, 3}, X} contains the union {1, 2} ∪ {2, 3} = {1, 2, 3}, but it misses the intersection {1, 2} ∩ {2, 3} = {2}.

Prompt: Which single set must be added? Enter its members.

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

### Continuity

A function is continuous when the preimage of every open set is open. On the line, the prompts use one open interval. On a finite space, there is only one nonempty open set to check besides the whole space.

**Type.** Preimage under a line. Band: early.

Prompt: f(x) = 2x + 1. The preimage of (3, 7) is (a, b). Enter a, b.

Work: 2x + 1 = 3 gives x = 1. 2x + 1 = 7 gives x = 3.

Answer: `1, 3`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

**Type.** Preimage under a square, one interval. Band: mid.

Prompt: f(x) = x^2. The preimage of (−1, 4) is (a, b). Enter a, b.

x^2 is always greater than −1, and x^2 < 4 means −2 < x < 2.

Answer: `-2, 2`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

**Type.** Preimage under a square, two intervals. Band: mid.

Prompt: f(x) = x^2. The preimage of (1, 4) is two open intervals. Enter all four endpoints, in increasing order.

The pieces are (−2, −1) and (1, 2).

Answer: `-2, -1, 1, 2`

Tolerance: 0

formatHint: `Enter integers separated by a comma, in increasing order.`

**Type.** A step function whose preimage is a closed ray. Band: late. Choice.

Prompt: f(x) = 0 for x < 0 and f(x) = 1 for x ≥ 0. Is the preimage of (1/2, 2) an open set?

That preimage is [0, ∞), which contains 0 but no points to the left of 0.

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `no`, letter n. Option `yes`, letter y.

**Type.** A finite map. Band: mid. Choice.

X = {1, 2, 3} with open sets ∅, {1}, {1, 2}, and X. Y = {0, 1} with open sets ∅, {1}, and Y.

Prompt: f(1) = 1, f(2) = 0, f(3) = 0. Is f continuous?

The preimage of {1} is {1}, which is open in X. The preimage of Y is X.

Choice: correct token `yes`.

Companion, same spaces: f(1) = 0, f(2) = 1, f(3) = 0. The preimage of {1} is {2}, which is not open. Correct token `no`.

**Type.** How many maps are continuous. Band: late.

Prompt: Same two spaces. A map from X to Y is continuous exactly when the preimage of {1} is open in X. How many of the 8 maps X → Y are continuous?

The open sets that can be that preimage are ∅, {1}, {1, 2}, and X. Each one determines the map: those points go to 1, and the rest go to 0. That is 4 maps.

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

### Connectedness

Two sets that cannot be joined by an interval inside the set are different pieces. Count the pieces.

**Type.** Three pieces. Band: early.

Prompt: How many connected pieces does [0, 1] ∪ (2, 3) ∪ {5} have?

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** The line with two points deleted. Band: early.

Prompt: Remove 0 and 1 from the real line. How many connected pieces remain?

The pieces are (−∞, 0), (0, 1), and (1, ∞).

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Intermediate value, as a choice. Band: mid.

Prompt: f is continuous on [0, 3], f(0) = −2, and f(3) = 4. Must f take the value 1 somewhere on [0, 3]?

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `yes`. The lesson names this the intermediate-value fact. The player is not asked to prove it.

**Type.** A finite space can be connected. Band: late. Choice.

Prompt: X = {1, 2} with open sets ∅, {1}, and X. Is X connected?

The closed sets are X, {2}, and ∅. The only sets that are both open and closed are ∅ and X, so the space does not split.

Choice: correct token `yes`.

### Compactness

On the line, a set is compact when it is closed and bounded. The prompts say that test, so the player is not reciting a theorem by name.

**Type.** Closed and bounded. Band: mid. Choice.

Prompt: Using the test "closed and bounded", is [0, 1] compact?

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `yes`.

Companions, same hint and options: (0, 1] is correct token `no` (not closed). [0, ∞) is correct token `no` (not bounded). [−2, 2] ∪ {5} is correct token `yes`.

**Type.** A maximum on a compact interval. Band: mid.

Prompt: f(x) = x^2 − 2x on [−1, 2]. What is the maximum value?

The vertex is at x = 1, where f(1) = −1. The ends are f(−1) = 3 and f(2) = 0. The maximum is 3.

Answer: `3`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** A cover with no finite subcover. Band: late. Choice.

Prompt: The sets (1/n, 2), for every integer n ≥ 1, cover (0, 1]. Does some finite bunch of them still cover (0, 1]?

Any finite bunch has a largest n, call it N. The point 1/(N + 1) is in (0, 1] and is not in (1/N, 2).

formatHint: `Enter yes (y) or no (n).`

Choice: correct token `no`.

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Open, closed, or neither for an interval; the largest ε; yes/no on a three-point topology; preimage under 2x + 1; a component count. |
| Mid | 8–19 | A single point versus the whole line, boundary points, the missing set {1, 2}, closure of {2}, preimage under x^2, finite-space continuity, the intermediate-value choice, closed-and-bounded, the maximum on [−1, 2]. |
| Late | 20 and above | (0, 1) ∪ {5}, the interior of [0, 2] ∪ {3}, the missing intersection {2}, the step-function preimage, connectedness of the two-point space, the cover with no finite subcover. |

**Implementation note.** The band needs `progress.solved` for `point-set-topology`. `makeProblem` does not take that argument yet. Lists say "in increasing order" in the hint. Do not ask the player to type the empty set.

## Progression fit

Opens after 40 correct matrix-calculus answers and `highWater` ≥ 1,992,294,600. Each correct answer adds 52,428,800 and one solve. Each wrong answer subtracts 52,428,800. After 42 correct answers here, abstract algebra: groups may open, together with that next `minScore`. `withFullUnlock` would include this id once it sits in `TOPIC_BASE`. This task does not put it there.

## Non-overlap

- ε is a neighborhood radius, not a limit to compute. Calculus already asks for limits.
- The intermediate-value item is one yes/no. It does not ask for a root or a derivative.
- No metric-space axioms, no product spaces, no quotient spaces, no separation axioms, and no proof that a cover has a subcover beyond the one explicit (0, 1] example.
- Homeomorphism is left out. Compactness and connectedness are enough for this pass, and a homeomorphism question is a disguised proof.

## Later visuals

Optional, and only until a number line exists: `card`, with the set written as text such as `[0, 1) ∪ {5}`. A future `number-line` picture may mark filled and hollow ends. The answer is never read off a picture that hides a number the prompt should have stated.
