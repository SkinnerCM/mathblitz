import type { ChoiceSpec, VisualSpec } from "../types";

export type Band = "early" | "mid" | "late";

/** Early is under 8 solves, mid is 8–19, and late is 20 and up. A missing count is early. */
export function bandFor(solved: number | undefined): Band {
  const count = Number.isFinite(solved) ? Math.max(0, Math.trunc(solved ?? 0)) : 0;
  if (count < 8) return "early";
  if (count < 20) return "mid";
  return "late";
}

export function card(caption: string, lines: string[]): VisualSpec {
  return { kind: "card", lines, caption };
}

export function rowsText(rows: readonly (readonly number[])[]): string {
  const parts = rows.map((row) => `(${row.join(", ")})`);
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

export function yesNo(correct: "yes" | "no"): ChoiceSpec {
  return {
    correct,
    options: [
      { token: "yes", label: "yes", letter: "y" },
      { token: "no", label: "no", letter: "n" },
    ],
  };
}

export function flat(rows: readonly (readonly number[])[]): number[] {
  return rows.flat();
}
