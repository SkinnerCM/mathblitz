import { describe, expect, it } from "vitest";
import { gradeAnswer } from "../web/src/check";
import { insertKey, keyset, radicalPieces } from "../web/src/ui/keypad";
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
