import { describe, expect, it } from "vitest";
import { gradeAnswer, gradeMatrix, parseShape } from "../web/src/check";
import type { Problem } from "../web/src/types";

describe("matrix shape", () => {
  it("accepts comma, x, times, and space forms from 1 to 4", () => {
    expect(parseShape("2,1")).toEqual({ rows: 2, cols: 1 });
    expect(parseShape("2x1")).toEqual({ rows: 2, cols: 1 });
    expect(parseShape("2×1")).toEqual({ rows: 2, cols: 1 });
    expect(parseShape("2 1")).toEqual({ rows: 2, cols: 1 });
    expect(parseShape(" 4, 4 ")).toEqual({ rows: 4, cols: 4 });
  });

  it("rejects letters, zero, and sizes past 4", () => {
    expect(parseShape("2")).toBeNull();
    expect(parseShape("a,b")).toBeNull();
    expect(parseShape("0,1")).toBeNull();
    expect(parseShape("2,5")).toBeNull();
    expect(parseShape("5x1")).toBeNull();
  });
});

describe("matrix grading", () => {
  const column = [[3], [-1]];

  it("accepts the matching column", () => {
    expect(gradeMatrix(column, { rows: 2, cols: 1 }, [3, -1])).toBe("correct");
  });

  it("rejects the same entries in the wrong shape", () => {
    expect(gradeMatrix(column, { rows: 1, cols: 2 }, [3, -1])).toBe("wrong");
  });

  it("rejects a transposed vector", () => {
    expect(gradeMatrix(column, { rows: 1, cols: 2 }, [3, -1])).toBe("wrong");
    expect(gradeMatrix([[1, 2], [3, 4]], { rows: 2, cols: 2 }, [1, 3, 2, 4])).toBe("wrong");
  });

  it("rejects one wrong entry", () => {
    expect(gradeMatrix(column, { rows: 2, cols: 1 }, [3, 0])).toBe("wrong");
  });

  it("does not grade empty cells", () => {
    expect(gradeMatrix(column, { rows: 2, cols: 1 }, [3, null])).toBe("incomplete");
    expect(gradeMatrix(column, { rows: 1, cols: 2 }, [null, null])).toBe("incomplete");
  });

  it("accepts nonzero scalar multiples for vector answers but rejects zero and wrong length", () => {
    const direction: Problem = {
      tierId: "linear-algebra",
      prompt: "Enter any nonzero vector on this line.",
      answer: [1, -2],
      tolerance: 0,
      formatHint: "vector",
      upTo: "nonzero-scale",
    };

    expect(gradeAnswer(direction, "-1, 2")).toBe("correct");
    expect(gradeAnswer(direction, "1, -2")).toBe("correct");
    expect(gradeAnswer(direction, "0, 0")).toBe("incorrect");
    expect(gradeAnswer(direction, "1, -2, 3")).toBe("incorrect");
  });

  it("keeps ordinary vector answers exact when no equivalence is requested", () => {
    const product: Problem = {
      tierId: "linear-algebra",
      prompt: "Enter the product.",
      answer: [2, 4],
      tolerance: 0,
      formatHint: "vector",
    };

    expect(gradeAnswer(product, "2, 4")).toBe("correct");
    expect(gradeAnswer(product, "1, 2")).toBe("incorrect");
  });

  it("applies nonzero-scale to an n by 1 matrix without changing shape checks", () => {
    expect(gradeMatrix(column, { rows: 2, cols: 1 }, [-3, 1], "nonzero-scale")).toBe("correct");
    expect(gradeMatrix(column, { rows: 1, cols: 2 }, [-3, 1], "nonzero-scale")).toBe("wrong");
    expect(gradeMatrix(column, { rows: 2, cols: 1 }, [0, 0], "nonzero-scale")).toBe("wrong");
  });

  it("accepts independent bases of the same span and rejects dependent columns", () => {
    const expected = [[1, 0], [0, 1]];
    expect(gradeMatrix(expected, { rows: 2, cols: 2 }, [0, 1, 1, 0], "same-span")).toBe("correct");
    expect(gradeMatrix(expected, { rows: 2, cols: 2 }, [1, 1, 0, 0], "same-span")).toBe("wrong");
    expect(gradeMatrix(expected, { rows: 2, cols: 1 }, [1, 0], "same-span")).toBe("wrong");
  });

  it("supports same-span checks for flat basis lists", () => {
    const basis: Problem = {
      tierId: "linear-algebra",
      prompt: "Enter a basis of the same plane.",
      answer: [1, 0, 0, 1],
      tolerance: 0,
      formatHint: "two vectors",
      upTo: "same-span",
      spanOf: 2,
    };

    expect(gradeAnswer(basis, "0, 1, 1, 0")).toBe("correct");
    expect(gradeAnswer(basis, "1, 1, 0, 0")).toBe("incorrect");
  });
});
