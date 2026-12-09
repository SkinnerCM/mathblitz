export const WELCOME_ART = `
           __            |
          |  |           |
          |  |           |
     _____|  |_____      |        __________
    |              |     |       |          |
     ‾‾‾‾‾|  |‾‾‾‾‾      |        ‾‾‾‾‾‾‾‾‾‾
          |  |           |
          |  |           |
           ‾‾            |
 ________________________|_______________________
                         |
                         |
                         |
                         |
                         |
                         |
                         |
                         |
                         |
`;

const CELL_W = 12;
const CELL_H = 18;

export interface WelcomeArtGeometry {
  viewBox: string;
  strokes: string[];
}

function artLines(source: string): string[] {
  return source
    .replace(/^\r?\n/, "")
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+$/, ""));
}

function cell(lines: string[], row: number, col: number): string {
  return lines[row]?.[col] ?? "";
}

/**
 * Times sign centered under the plus. Each arm is a hollow bar:
 * open space between the long edges, and a cap across each end.
 */
function addTimesSign(strokes: string[]): void {
  const cx = 144;
  const cy = 266;
  const arm = 72;
  const thick = 18;
  const points: Array<[number, number]> = [
    [-thick, -arm], [thick, -arm],
    [thick, -thick], [arm, -thick], [arm, thick], [thick, thick],
    [thick, arm], [-thick, arm],
    [-thick, thick], [-arm, thick], [-arm, -thick], [-thick, -thick],
  ];
  const turn = Math.SQRT1_2;
  const drawn = points.map(([x, y]) => [
    Math.round(cx + x * turn - y * turn),
    Math.round(cy + x * turn + y * turn),
  ]);
  const first = drawn[0];
  if (!first) return;
  const rest = drawn.slice(1).map(([x, y]) => `L ${x} ${y}`).join(" ");
  strokes.push(`M ${first[0]} ${first[1]} ${rest} Z`);
}

/** Division centered on the minus, which the character grid cannot hit. */
function addDivision(strokes: string[]): void {
  const cx = 468;
  const barTop = 243;
  const barBottom = 261;
  const barHalf = 54;
  const radius = 12;
  strokes.push(`M ${cx - barHalf} ${barTop} H ${cx + barHalf} V ${barBottom} H ${cx - barHalf} Z`);
  for (const cy of [barTop - 18 - radius, barBottom + 18 + radius]) {
    strokes.push(`M ${cx - radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx + radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx - radius} ${cy}`);
  }
}

/** Turn the splash into fixed strokes so a font cannot shift the columns. */
export function welcomeArtGeometry(source = WELCOME_ART): WelcomeArtGeometry {
  const lines = artLines(source);
  const rows = lines.length;
  const cols = Math.max(1, ...lines.map((line) => line.length));
  const strokes: string[] = [];

  for (let row = 0; row < rows; row += 1) {
    const line = lines[row] ?? "";
    let col = 0;
    while (col < line.length) {
      const mark = line[col];
      if (mark !== "_" && mark !== "‾") {
        col += 1;
        continue;
      }
      const start = col;
      while (line[col] === mark) col += 1;
      const end = col - 1;
      const y = mark === "_" ? (row + 1) * CELL_H : row * CELL_H;
      const toward = mark === "_" ? row + 1 : row - 1;
      let x1 = start * CELL_W;
      let x2 = (end + 1) * CELL_W;
      if (cell(lines, row, start - 1) === "|" || cell(lines, toward, start - 1) === "|") {
        x1 = (start - 0.5) * CELL_W;
      }
      if (cell(lines, row, end + 1) === "|" || cell(lines, toward, end + 1) === "|") {
        x2 = (end + 1.5) * CELL_W;
      }
      strokes.push(`M ${x1} ${y} H ${x2}`);
    }
  }

  for (let col = 0; col < cols; col += 1) {
    let row = 0;
    while (row < rows) {
      if (cell(lines, row, col) !== "|") {
        row += 1;
        continue;
      }
      const start = row;
      while (cell(lines, row, col) === "|") row += 1;
      const x = (col + 0.5) * CELL_W;
      strokes.push(`M ${x} ${start * CELL_H} V ${row * CELL_H}`);
    }
  }

  addTimesSign(strokes);
  addDivision(strokes);

  return { viewBox: `0 0 ${cols * CELL_W} ${rows * CELL_H}`, strokes };
}

/** Draw the welcome splash. The lines stay put on every screen. */
export function mountWelcomeArt(host: HTMLElement): SVGSVGElement {
  const { viewBox, strokes } = welcomeArtGeometry();
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "welcome-art");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("fill", "none");
  group.setAttribute("stroke", "currentColor");
  group.setAttribute("stroke-width", "2");
  group.setAttribute("stroke-linecap", "square");
  group.setAttribute("stroke-linejoin", "miter");
  for (const d of strokes) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    group.append(path);
  }
  svg.append(group);
  host.append(svg);
  return svg;
}
