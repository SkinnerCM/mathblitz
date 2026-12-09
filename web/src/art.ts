export const WELCOME_ART = `
           __            |
          |  |           |
          |  |           |
     _____|  |_____      |      ______________
    |              |     |     |              |
     ‾‾‾‾‾|  |‾‾‾‾‾      |      ‾‾‾‾‾‾‾‾‾‾‾‾‾‾
          |  |           |
          |  |           |
           ‾‾            |
 ________________________|_______________________
                         |
                         |            _
       XXX    XXX        |           ( )
        XXX  XXX         |            ‾
          XXXX           |      |||||||||||||
        XXX  XXX         |            _
       XXX    XXX        |           ( )
                         |            ‾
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

  for (let row = 0; row < rows; row += 1) {
    const line = lines[row] ?? "";
    for (let col = 0; col < line.length; col += 1) {
      const mark = line[col];
      const x = col * CELL_W;
      const y = row * CELL_H;
      if (mark === "X") {
        const inset = 2;
        strokes.push(
          `M ${x + inset} ${y + inset} L ${x + CELL_W - inset} ${y + CELL_H - inset} M ${x + CELL_W - inset} ${y + inset} L ${x + inset} ${y + CELL_H - inset}`,
        );
      } else if (mark === "(" || mark === ")") {
        const bow = mark === "(" ? x + CELL_W * 0.28 : x + CELL_W * 0.72;
        const edge = mark === "(" ? x + CELL_W * 0.78 : x + CELL_W * 0.22;
        strokes.push(`M ${edge} ${y + 2} Q ${bow} ${y + CELL_H / 2} ${edge} ${y + CELL_H - 2}`);
      }
    }
  }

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
