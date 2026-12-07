# MathBlitz (browser)

A terminal-style math game. It starts as a plain CRT prompt — pick addition, subtraction, multiplication, or division and a number of digits — then unlocks harder tiers and a slightly richer skin as your best score climbs. The answer box never goes away.

The original Python game stays in the repository root. This folder does not replace it.

## Play

```bash
cd web
npm install
npm run dev
```

Open the URL Vite prints. `npm run build` writes a static site to `web/dist`. `npm run preview` serves that build.

Add `?seed=1` to the URL for a repeatable problem sequence.

## Rules

- A correct answer scores +100. An incorrect answer scores -100. Input that is empty or not a number does not change the score.
- Tiers unlock from your best score and stay unlocked if the current score drops.
- At the menu, 1–4 are the four operations. 5–13 are later tiers once they unlock. Q quits. RESET clears the saved score.
- B returns to the menu. During a problem, any other entry after a wrong answer retries that problem.
- Division problems divide evenly. Arithmetic operands have exactly the number of digits you asked for (1–8, or 1–7 for multiplication).

## Tiers

| Best score | Tier | What you practice |
| --- | --- | --- |
| 0 | Arithmetic | Add, subtract, multiply, divide |
| 400 | Roots & Exponents | Roots and integer powers |
| 800 | Pre-algebra | Evaluate, combine, one-step equations |
| 1300 | Algebra 1 | Linear equations, slope, functions |
| 1800 | Algebra 2 | Quadratics, logs, exponent rules |
| 2400 | Geometry | Area, circles, right triangles |
| 3000 | Trigonometry | Special angles and ratios |
| 3700 | Pre-calculus | Sequences, composition, rates |
| 4500 | Calculus | Derivatives, integrals, limits |
| 5400 | Linear Algebra | Determinants, dot products, matrices |

Skins stack. Reaching a tier adds color, cards, plots, shapes, a unit circle, a grid, and finally matrix visuals on top of the same terminal.

Score and best score are stored in `localStorage` under `mathblitz.v1`.

## Tests

From this folder, `npm test` runs Vitest against `tests/` at the repository root. `npm run typecheck` runs `tsc --noEmit`.

Pure modules, safe to import from those tests:

- `web/src/rng` — `mulberry32`
- `web/src/state/progression` — `TIERS`, `freshProgress`, `applyResult`, `unlockedTiers`, `highestUnlocked`
- `web/src/generators` — `makeProblem`, `validateArithmeticOptions`
- `web/src/check` — `gradeAnswer`, `normalize`
