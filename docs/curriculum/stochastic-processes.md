# Stochastic Processes

Live Math Blitz subject. The generator is `web/src/generators/stochasticProcesses.ts`.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `stochastic-processes` |
| Level | 24 |
| Title | Stochastic Processes |
| Summary line | Transition probabilities, steady states, absorption times, random walks, Poisson counts, and martingale checks. |
| Chain predecessor | Statistics (level 23) |
| Chain successor | Tensors (level 25) |
| Points per correct answer | 838,860,800 |
| Clears to open the next tier | 50 |
| `minScore` to open this tier | 38,587,601,400 |

`pointsFor(24) = 100 * 2^23`. `clearsToAdvance(24) = 50`. The gate is 48 correct statistics answers and `highWater` at least 38,587,601,400.

Statistics stays on samples, intervals, correlation, and regression. This subject starts at Markov chains. Tensors and everything after them move up one level. There is no fractional level.

## Frame

Deterministic counts and probabilities on chains with two or a few states. No proofs.

In scope: one entry of a 2-state transition, or the state probability after 1, 2, or 3 steps; one coordinate of a steady-state distribution; expected steps to absorption; expected position of a simple random walk and the probability of being back at 0; the expected count of a Poisson process; and a yes-or-no martingale check.

Out of scope: Ito calculus, stochastic integrals, measure theory, continuous-state diffusions, and any proof.

## How answers are graded

An integer, or a fraction such as 3/4. Tolerance 0. Yes or no uses y or n.

`given[]` holds the same integers the prompt prints, in the order a test needs to recompute the answer. No card visual. The prompt states the rule for that item, and the player evaluates it.

## Topic progression

1. Read one step of a 2-state transition matrix whose entries are quarters. Then compute the state probability after two steps, then after three.
2. Solve πP = π for a 2-state chain. The probability of state 1 is the second leave count divided by the sum of the leave counts.
3. Expected steps out of one transient state. Then a fair walk absorbed at both ends: from k the expected steps are k times (N − k).
4. Expected position of a walk that steps +1 or −1. Then the probability of being back at 0 after 2, 4, or 6 steps.
5. Expected event count λt on an interval. A fractional rate comes last.
6. Decide whether a sequence is a martingale. Early items are a fair step, a constant value, or a step that always adds 1. Later items use unequal probabilities or multiply the fortune by 2 or by 0.

## Question types and examples

### Transition

**Type.** One step. Band: early.

Prompt: Transition. The first row is 1/4, 3/4. The second row is 4/4, 0/4. Start at state 1. After 1 step, what is the probability of state 2?

Answer: `3/4`

### Steady state

**Type.** State 1. Bands: early and middle.

Prompt: Steady state. State 1 sends 1 of every 4 steps to state 2. State 2 sends 2 of every 4 steps to state 1. The steady-state probability of state 1 is the second count divided by the sum of the two counts. What is the steady-state probability of state 1?

Work: 2/(1+2) = 2/3.

Answer: `2/3`

### Absorption

**Type.** One transient state. Band: early.

Prompt: Absorption. State 0 is absorbing. State 1 stays with probability 2/4 and otherwise moves to state 0. Expected steps E from state 1 satisfy E = 1 + (2/4) E. What is E?

Work: E = 1 + E/2, so E = 2.

Answer: `2`

**Type.** Fair walk. Bands: middle and last.

Prompt: States 0 and 4 are absorbing. Expected steps from k equal k times (4 − k). Start at 2.

Answer: `4`

### Random walk

**Type.** Expected position. Bands: early and middle.

Prompt: Random walk. Each step is +1 with probability 1/2 and −1 with probability 1/2. After 5 steps, what is the expected position?

Answer: `0`

**Type.** Return. Band: last.

Prompt: The probability of being back at 0 after 2 steps is the number of sequences with 1 plus step, divided by 2^2.

Answer: `1/2`

### Poisson

**Type.** Integer rate. Bands: early and middle.

Prompt: Poisson. The rate is 2 events per unit time and the interval has length 3. What is the expected count?

Answer: `6`

**Type.** Half rate. Band: last.

Prompt: The rate is 1/2 and the interval has length 5.

Answer: `5/2`

### Martingale

**Type.** Yes or no. Every band.

Prompt: Martingale. With probability 1/2 the value changes by 1, and otherwise the value changes by -1. Is it a martingale?

Answer: yes (y)

A fortune multiplied by 2 with probability 2/4, and by 0 otherwise, is also a martingale. Any other probability in that pair is not.
