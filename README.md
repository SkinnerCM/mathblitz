# MathBlitz

MathBlitz is a math practice game. It starts as a bare terminal: you pick an
operation and a digit count, then answer problems for points (+100 for a right
answer, -100 for a wrong one). As your score climbs, the game unlocks harder
math and a richer interface.

The repo has two versions of the game:

| Version | Where | Status |
|---|---|---|
| Original terminal game (Python) | repo root (`main.py`, `main_menu.py`, `op_menu.py`, `problem_generator.py`, `input_processing.py`, `vecs.py`) | Kept unchanged as the reference implementation |
| Browser game (TypeScript + HTML + CSS) | [`web/`](web/) | The progressive, tiered version |

## Play the original terminal game

```sh
python main.py
```

You need Python 3 and nothing else.

## Play the browser game

```sh
cd web
npm install
npm run dev      # start the dev server, then open the URL it prints
npm test         # run the generator and progression tests
```

See [`web/README.md`](web/README.md) for the full details.

### Tiers

The browser game starts on the same terminal screen as the Python game. Each
new tier adds visual polish on top of that screen. The question-and-answer loop
never changes.

| # | Tier | Unlocks at score |
|---|---|---|
| 1 | Arithmetic (pick operation + digits) | 0 |
| 2 | Square roots & exponents | 400 |
| 3 | Pre-algebra | 800 |
| 4 | Algebra 1 | 1300 |
| 5 | Algebra 2 | 1800 |
| 6 | Geometry | 2400 |
| 7 | Trigonometry | 3000 |
| 8 | Pre-calculus | 3700 |
| 9 | Calculus | 4500 |
| 10 | Linear algebra (matrices + visuals) | 5400 |

Unlocks are based on the highest score you have reached. If wrong answers later
lower your score, any tier you already unlocked stays open.
