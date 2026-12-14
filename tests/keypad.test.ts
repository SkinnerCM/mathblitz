import { describe, expect, it } from "vitest";
import { gradeAnswer } from "../web/src/check";
import { insertKey, keypadLayout, keyset, NUMERIC_PAD_TEMPLATE, paintKeypadGrid, radicalPieces } from "../web/src/ui/keypad";
import type { Problem } from "../web/src/types";

function numericProblem(answer: number): Problem {
  return {
    tierId: "trigonometry",
    prompt: "answer",
    answer,
    tolerance: 0,
    formatHint: "Enter an exact answer.",
  };
}

function typeKeys(keys: readonly string[]): { value: string; caret: number } {
  return keys.reduce(
    (state, key) => insertKey(state.value, state.caret, key),
    { value: "", caret: 0 },
  );
}

function idsFor(input: Parameters<typeof keyset>[0]): string[] {
  return keyset(input).map((key) => key.id);
}

describe("touch answer grading parity", () => {
  it("keeps a parenthesized radicand grouped", () => {
    const grouped = numericProblem(Math.sqrt(3 / 2));
    const split = numericProblem(Math.sqrt(3) / 2);

    expect(gradeAnswer(grouped, "√(3/2)")).toBe("correct");
    expect(gradeAnswer(grouped, "sqrt(3/2)")).toBe("correct");
    expect(gradeAnswer(grouped, "√3/2")).toBe("incorrect");
    expect(gradeAnswer(split, "√3/2")).toBe("correct");
    expect(gradeAnswer(split, "sqrt(3)/2")).toBe("correct");
    expect(gradeAnswer(split, "√(3/2)")).toBe("incorrect");
  });

  it("preserves simple grouped and unary-negative numeric input", () => {
    expect(gradeAnswer(numericProblem(3), "(3)")).toBe("correct");
    expect(gradeAnswer(numericProblem(-2), "-(2)")).toBe("correct");
  });

  it("grades the keypad's pi and implicit-multiplication forms", () => {
    expect(gradeAnswer(numericProblem(20 * Math.PI), "20π")).toBe("correct");
    expect(gradeAnswer(numericProblem(20 * Math.PI), "20pi")).toBe("correct");
    expect(gradeAnswer(numericProblem(2 * Math.sqrt(3)), "2√3")).toBe("correct");
    expect(gradeAnswer(numericProblem(-Math.PI / 4), "-π/4")).toBe("correct");
  });
});

describe("context-aware keypad keysets", () => {
  it("keeps arithmetic answer pads exact and operation-aware", () => {
    const digits = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0"];
    const expected = [...digits, "backspace", "enter", "menu"];
    for (const arithmeticOp of ["add", "mul", "div"] as const) {
      expect(idsFor({
        phase: "answer",
        tierId: "arithmetic",
        arithmeticOp,
        formatHint: "Enter an integer.",
      })).toEqual(expected);
    }

    expect(idsFor({
      phase: "answer",
      tierId: "arithmetic",
      arithmeticOp: "sub",
      formatHint: "Enter an integer.",
    })).toEqual([...expected, "minus"]);
  });

  it("keeps zero and the arithmetic control actions wired to their ids", () => {
    const keys = keyset({
      phase: "answer",
      tierId: "arithmetic",
      arithmeticOp: "add",
      formatHint: "Enter an integer.",
    });

    expect(keys.find((key) => key.id === "0")?.insert).toBe("0");
    expect(keys.find((key) => key.id === "backspace")?.action).toBe("backspace");
    expect(keys.find((key) => key.id === "menu")?.action).toBe("menu");
    expect(keys.find((key) => key.id === "enter")?.action).toBe("enter");
    expect(insertKey("", 0, "0")).toEqual({ value: "0", caret: 1 });
  });

  it("keeps every arithmetic answer free of symbols, decimal, slash, and comma", () => {
    for (const arithmeticOp of ["add", "sub", "mul", "div"] as const) {
      const ids = idsFor({
        phase: "answer",
        tierId: "arithmetic",
        arithmeticOp,
        formatHint: "Enter an integer.",
      });
      expect(ids).not.toEqual(expect.arrayContaining(["sqrt", "pi", "dot", "slash", "comma"]));
    }
  });

  it("uses the unsigned integer pad for arithmetic setup prompts", () => {
    const expected = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", "backspace", "enter", "menu"];
    for (const phase of ["ask-level", "ask-digits", "ask-dividend", "ask-divisor"] as const) {
      expect(idsFor({ phase })).toEqual(expected);
    }
  });

  it("offers both symbols for trigonometry and only the requested symbol for hints", () => {
    const trig = idsFor({ phase: "answer", tierId: "trigonometry", formatHint: "Enter an exact answer." });
    expect(trig).toEqual(expect.arrayContaining(["sqrt", "pi"]));

    const piHint = idsFor({ phase: "answer", tierId: "geometry", formatHint: "Type pi for π." });
    expect(piHint).toContain("pi");
    expect(piHint).not.toContain("sqrt");

    const rootHint = idsFor({ phase: "answer", tierId: "roots", formatHint: "Type root 3 or root 2." });
    expect(rootHint).toContain("sqrt");
    expect(rootHint).not.toContain("pi");
  });

  it("keeps exponent-rule answers on the integer pad", () => {
    const ids = idsFor({
      phase: "answer",
      tierId: "algebra-2",
      formatHint: "Enter an integer.",
      visualKind: "powers",
    });
    expect(ids).toEqual([
      "7", "8", "9", "4", "5", "6", "1", "2", "3", "0",
      "backspace", "enter", "menu",
    ]);
    expect(ids).not.toEqual(expect.arrayContaining(["minus", "dot", "slash", "comma"]));
  });

  it("offers the phone keyboard on the menu and the name prompt only", () => {
    expect(idsFor({ phase: "menu" })).toContain("keyboard");
    expect(idsFor({ phase: "menu" })).not.toContain("reset");
    expect(idsFor({ phase: "confirm-reset" })).toEqual(["keyboard", "backspace", "enter"]);
    expect(idsFor({ phase: "ask-name" })).toEqual(["keyboard", "backspace", "enter"]);
    expect(idsFor({ phase: "answer", tierId: "arithmetic", arithmeticOp: "add" })).not.toContain("keyboard");
    expect(idsFor({ phase: "ask-level" })).not.toContain("keyboard");
    expect(idsFor({ phase: "feedback" })).not.toContain("keyboard");
    expect(keyset({ phase: "menu" }).find((key) => key.id === "keyboard")?.action).toBe("keyboard");
  });

  it("exposes touch actions for menu, feedback, and choice phases", () => {
    const menu = idsFor({ phase: "menu" });
    expect(menu).toContain("q");
    expect(menu).not.toContain("reset");

    const feedback = idsFor({ phase: "feedback" });
    expect(feedback).toContain("menu");
    const addition = idsFor({ phase: "answer", tierId: "arithmetic", arithmeticOp: "add", formatHint: "Enter an integer." });
    expect(addition).toContain("menu");
    expect(addition).not.toContain("minus");
    expect(addition).not.toContain("dot");
    expect(addition).not.toContain("slash");
    const subtraction = idsFor({ phase: "answer", tierId: "arithmetic", arithmeticOp: "sub", formatHint: "Enter an integer." });
    expect(subtraction).toContain("minus");
    expect(subtraction).not.toContain("dot");
    expect(subtraction).not.toContain("slash");

    const choiceKeys = keyset({
      phase: "answer",
      tierId: "calculus",
      formatHint: "Choose one.",
      choice: {
        options: [
          { token: "converges", label: "converges", letter: "C" },
          { token: "diverges", label: "diverges", letter: "D" },
        ],
      },
    });
    expect(choiceKeys.map((key) => key.id)).toEqual(expect.arrayContaining(["choice:converges", "choice:diverges"]));
    expect(choiceKeys.find((key) => key.id === "choice:converges")?.insert).toBe("converges");
  });
});

function painted(input: Parameters<typeof keyset>[0]) {
  return keypadLayout(keyset(input)).map((plan) => {
    const row = { className: "", style: { gridTemplateColumns: "", gridAutoFlow: "" } };
    const buttons = plan.cells.map((cell) => ({ id: cell.key.id, style: { gridColumn: "" } }));
    paintKeypadGrid(row, buttons, plan);
    return {
      shared: plan.shared,
      className: row.className,
      ids: buttons.map((button) => button.id),
      template: row.style.gridTemplateColumns,
      flow: row.style.gridAutoFlow,
      columns: buttons.map((button) => button.style.gridColumn),
    };
  });
}

const DIGIT_IDS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "backspace", "menu", "0", "enter"];
const DIGIT_SPANS = [
  "span 2", "span 2", "span 2",
  "span 2", "span 2", "span 2",
  "span 2", "span 2", "span 2",
  "span 1", "span 1", "span 2", "span 2",
];

function trackSums(columns: string[]): number[] {
  const sums: number[] = [];
  let sum = 0;
  for (const column of columns) {
    sum += Number(column.replace("span ", ""));
    if (sum >= 6) {
      sums.push(sum);
      sum = 0;
    }
  }
  if (sum > 0) sums.push(sum);
  return sums;
}

describe("symmetric numeric keypad", () => {
  it("paints four equal digit rows and a half-width backspace and menu", () => {
    const rows = painted({
      phase: "answer",
      tierId: "arithmetic",
      arithmeticOp: "add",
      formatHint: "Enter an integer.",
    });

    expect(rows).toEqual([{
      shared: true,
      className: "pad-row pad-grid",
      ids: DIGIT_IDS,
      template: NUMERIC_PAD_TEMPLATE,
      flow: "row",
      columns: DIGIT_SPANS,
    }]);
    expect(trackSums(rows[0]?.columns ?? [])).toEqual([6, 6, 6, 6]);
  });

  it("keeps operator and symbol rows above the shared digit grid", () => {
    const subtraction = painted({
      phase: "answer",
      tierId: "arithmetic",
      arithmeticOp: "sub",
      formatHint: "Enter an integer.",
    });
    expect(subtraction.map((row) => row.ids)).toEqual([
      ["minus"],
      DIGIT_IDS,
    ]);
    expect(subtraction[0]?.shared).toBe(false);
    expect(subtraction[0]?.columns).toEqual([""]);
    expect(subtraction[1]?.shared).toBe(true);
    expect(subtraction[1]?.columns).toEqual(DIGIT_SPANS);

    const trig = painted({ phase: "answer", tierId: "trigonometry", formatHint: "Enter an exact answer." });
    expect(trig.map((row) => row.ids)).toEqual([
      ["sqrt", "pi", "lparen", "rparen"],
      ["minus", "dot", "slash", "comma"],
      DIGIT_IDS,
    ]);
    expect(trig[2]?.shared).toBe(true);
    expect(trig[2]?.template).toBe(NUMERIC_PAD_TEMPLATE);
    expect(trig[2]?.columns).toEqual(DIGIT_SPANS);
    expect(trig[2]?.className).toBe("pad-row pad-grid");
    const digitIds = new Set(trig[2]?.ids ?? []);
    for (const id of ["sqrt", "pi", "lparen", "rparen", "minus", "dot", "slash", "comma"]) {
      expect(digitIds.has(id)).toBe(false);
    }
  });

  it("keeps every key and leaves non-digit phases on the weighted action row", () => {
    const samples = [
      { phase: "answer", tierId: "arithmetic", arithmeticOp: "add", formatHint: "Enter an integer." },
      { phase: "answer", tierId: "arithmetic", arithmeticOp: "sub", formatHint: "Enter an integer." },
      { phase: "answer", tierId: "trigonometry", formatHint: "Enter an exact answer." },
      { phase: "menu" },
      { phase: "feedback" },
      { phase: "ask-name" },
      { phase: "secret" },
      { phase: "confirm-reset" },
      {
        phase: "answer",
        tierId: "calculus",
        formatHint: "Choose one.",
        choice: {
          options: [
            { token: "converges", label: "converges", letter: "C" },
            { token: "diverges", label: "diverges", letter: "D" },
          ],
        },
      },
    ] as const;

    for (const input of samples) {
      const rows = painted(input);
      expect(rows.flatMap((row) => row.ids).sort()).toEqual(keyset(input).map((key) => key.id).sort());
    }

    const menu = painted({ phase: "menu" });
    expect(menu[0]?.ids).toEqual(["q", "keyboard"]);
    expect(menu[0]?.shared).toBe(false);
    expect(menu[1]).toMatchObject({
      shared: true,
      className: "pad-row pad-grid",
      ids: ["7", "8", "9", "4", "5", "6", "1", "2", "3", "backspace", "0", "enter"],
      template: NUMERIC_PAD_TEMPLATE,
      columns: Array(12).fill("span 2"),
    });
    expect(trackSums(menu[1]?.columns ?? [])).toEqual([6, 6, 6, 6]);

    expect(painted({ phase: "feedback" })).toEqual([{
      shared: false,
      className: "pad-row",
      ids: ["menu", "enter"],
      template: "repeat(2, minmax(0, 1fr))",
      flow: "row",
      columns: ["", ""],
    }]);
    expect(painted({ phase: "secret" }).at(-1)?.template).toBe("repeat(3, minmax(0, 1fr))");
  });
});

describe("keypad insertion", () => {
  it("keeps the natural √,3,/,2 touch sequence keyboard-compatible", () => {
    const typed = typeKeys(["sqrt", "3", "/", "2"]);
    expect(typed).toEqual({ value: "√3/2", caret: 4 });
    expect(gradeAnswer(numericProblem(Math.sqrt(3) / 2), typed.value)).toBe("correct");
  });

  it("supports grouped radicals when the player taps parentheses", () => {
    const typed = typeKeys(["sqrt", "(", "3", "/", "2", ")"]);
    expect(typed.value).toBe("√(3/2)");
    expect(gradeAnswer(numericProblem(Math.sqrt(3 / 2)), typed.value)).toBe("correct");
  });

  it("inserts pi and deletes at the caret", () => {
    const pi = typeKeys(["2", "0", "pi"]);
    expect(pi.value).toBe("20π");
    expect(gradeAnswer(numericProblem(20 * Math.PI), pi.value)).toBe("correct");

    expect(insertKey("20π", 3, "backspace")).toEqual({ value: "20", caret: 2 });
  });

  it("marks the radicand span for the touch preview", () => {
    expect(radicalPieces("√3/2")).toEqual([
      { text: "√", overline: false },
      { text: "3", overline: true },
      { text: "/2", overline: false },
    ]);
    expect(radicalPieces("√(3/2)")).toEqual([
      { text: "√", overline: false },
      { text: "3/2", overline: true },
    ]);
  });
});
