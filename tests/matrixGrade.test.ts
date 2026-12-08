import { describe, expect, it } from "vitest";
import { gradeMatrix, parseShape } from "../web/src/check";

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
});
