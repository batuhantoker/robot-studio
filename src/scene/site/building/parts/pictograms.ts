/** What safety signs show, drawn after ISO 7010, which has none for robots. Every picture is 100 wide, y goes down. */
type Point = readonly [x: number, y: number];
type Pen = CanvasRenderingContext2D;

/** Safety colours: one each for a warning, a ban, a duty and a way out. */
const YELLOW = '#f7b500', RED = '#c0141d', BLUE = '#005a97', GREEN = '#1f8052', BLACK = '#0e0e10', WHITE = '#f7f7f5';

/** A closed outline with its corners rounded. */
export function rounded(corners: readonly Point[], r: number): Point[] {
  return corners.flatMap(([x, y], i) => {
    const [a, b] = [corners.at(i - 1)!, corners[(i + 1) % corners.length]].map(([u, v]) => Math.atan2(v - y, u - x));
    const half = Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 2, mid = a + half, far = r / Math.sin(Math.abs(half)), turn = Math.sign(half) * (Math.PI / 2 - Math.abs(half));
    const [cx, cy] = [x + far * Math.cos(mid), y + far * Math.sin(mid)];
    return Array.from({ length: 9 }, (_, k): Point => {
      const to = mid + Math.PI + turn - (2 * turn * k) / 8;
      return [cx + r * Math.cos(to), cy + r * Math.sin(to)];
    });
  });
}

const RISE = (100 * Math.sqrt(3)) / 2;
/** A triangle that stands `inset` inside the sign's. */
const triangle = (inset: number): Point[] => [[50, 2 * inset], [100 - inset * Math.sqrt(3), RISE - inset], [inset * Math.sqrt(3), RISE - inset]];
const square = (w: number, h: number): Point[] => [[0, 0], [w, 0], [w, h], [0, h]];

const disc = Array.from({ length: 72 }, (_, i): Point => [50 + 50 * Math.cos((i * Math.PI) / 36), 50 + 50 * Math.sin((i * Math.PI) / 36)]);
const wide = rounded(square(100, 50), 1.5);

/** The edge of the plate. */
export const EDGES: Readonly<Record<string, readonly Point[]>> = { robot: rounded(triangle(0), 6), entry: disc, helmet: disc, eyes: rounded(square(100, 100), 3), left: wide, right: wide };

function area(g: Pen, color: string, points: readonly Point[]): void {
  g.fillStyle = color;
  g.beginPath();
  points.forEach(([x, y]) => g.lineTo(x, y));
  g.fill();
}
function line(g: Pen, color: string, width: number, points: readonly Point[], cap: CanvasLineCap = 'round'): void {
  [g.strokeStyle, g.lineWidth, g.lineCap, g.lineJoin] = [color, width, cap, 'round'];
  g.beginPath();
  points.forEach(([x, y]) => g.lineTo(x, y));
  g.stroke();
}
function dot(g: Pen, color: string, x: number, y: number, r: number): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fill();
}

function robot(g: Pen): void {
  area(g, YELLOW, square(100, 100));
  area(g, BLACK, rounded(triangle(2.4), 5));
  area(g, YELLOW, rounded(triangle(9), 2));
  area(g, BLACK, [[25, 74], [47, 74], [47, 71], [44, 64], [28, 64], [25, 71]]);
  dot(g, BLACK, 36, 63, 6.2);
  line(g, BLACK, 7, [[36, 62], [45, 41]]);
  dot(g, BLACK, 45, 41, 5.2);
  line(g, BLACK, 6, [[45, 41], [62, 48]]);
  for (const [x, y, r] of [[36, 62, 2.1], [45, 41, 1.8]]) dot(g, YELLOW, x, y, r);
  dot(g, BLACK, 63, 48.5, 3.9);
  line(g, BLACK, 4, [[63, 48], [63, 56]], 'butt');
  line(g, BLACK, 3, [[58.5, 65], [58.5, 57.5], [67.5, 57.5], [67.5, 65]], 'butt');
}

function entry(g: Pen): void {
  area(g, WHITE, square(100, 100));
  dot(g, BLACK, 51, 19.5, 5.2);
  area(g, BLACK, rounded([[45.5, 26], [57.5, 26], [57, 58], [45.5, 58]], 2));
  for (const limb of [[[48, 29], [39.5, 38], [27.5, 42.5]], [[55.5, 29], [63, 38.5], [68.8, 50]], [[48.5, 54], [38, 64.5], [35, 79]], [[54, 55], [56, 64], [67, 78.5]]] as Point[][]) line(g, BLACK, 5.6, limb);
  line(g, RED, 8.6, [[18, 18], [82, 82]], 'butt');
  [g.strokeStyle, g.lineWidth] = [RED, 9.6];
  g.beginPath();
  g.arc(50, 50, 44, 0, 2 * Math.PI);
  g.stroke();
}

function helmet(g: Pen): void {
  area(g, BLUE, square(100, 100));
  g.fillStyle = WHITE;
  g.beginPath();
  g.moveTo(81, 39.5);
  g.bezierCurveTo(82, 21, 68, 9.5, 51, 9.5);
  g.bezierCurveTo(37, 9.5, 26, 18, 22.5, 32);
  g.bezierCurveTo(21, 36, 14, 34.5, 13.2, 39.5);
  g.fill();
  line(g, WHITE, 3, [[24, 42.5], [20.3, 55.5], [20.8, 59], [23.5, 60.5], [27, 60.5], [27, 67], [29, 72.5], [33, 75], [36.8, 75.5], [36.8, 83], [39.5, 86.5], [65, 86.5], [68.5, 83], [69, 71], [71.5, 62], [76, 54], [77.8, 42.5]], 'butt');
  dot(g, WHITE, 34, 46.5, 3.2);
}

function eyes(g: Pen): void {
  area(g, GREEN, square(100, 100));
  for (const [color, half, rise] of [[WHITE, 23, 15], [GREEN, 16.5, 10]] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(36.5 - half, 24);
    g.bezierCurveTo(36.5 - half * 0.45, 24 - rise * 1.3, 36.5 + half * 0.45, 24 - rise * 1.3, 36.5 + half, 24);
    g.bezierCurveTo(36.5 + half * 0.45, 24 + rise * 1.3, 36.5 - half * 0.45, 24 + rise * 1.3, 36.5 - half, 24);
    g.fill();
  }
  dot(g, WHITE, 36.5, 22, 9.6);
  dot(g, GREEN, 36.5, 22, 4.6);
  for (let row = 0; row < 6; row++) for (let i = -3; i <= 3; i++) dot(g, WHITE, 36.5 + i * (4 + 0.13 * row * row), 65 - 4.2 * row, 1.35);
  for (const [x, y] of [[26.6, 32.5], [21, 39], [13.4, 39]]) for (const s of [-1, 1]) dot(g, WHITE, 36.5 + s * x, y, 1.35);
  area(g, WHITE, [[20.5, 68.5], [52.5, 68.5], [51.5, 73.5], [48, 75.6], [40.3, 76.2], [40.3, 91.5], [32.7, 91.5], [32.7, 76.2], [25, 75.6], [21.5, 73.5]]);
  area(g, WHITE, [[74.7, 9], [83.3, 9], [83.3, 17.7], [92, 17.7], [92, 26.3], [83.3, 26.3], [83.3, 35], [74.7, 35], [74.7, 26.3], [66, 26.3], [66, 17.7], [74.7, 17.7]]);
}

/** Someone who runs out to the left, in a square 100 wide. */
function runner(g: Pen, color: string): void {
  dot(g, color, 41, 21, 7.2);
  area(g, color, rounded([[40, 30.5], [64, 30.5], [59.5, 57], [44, 57], [38, 38]], 2.5));
  line(g, color, 7, [[43.5, 34], [31.5, 47], [15, 47]], 'butt');
  line(g, color, 7, [[61, 34], [71.5, 47]]);
  area(g, color, [[45, 53], [57, 56], [38.5, 85], [35, 88.5], [27.5, 88.5]]);
  line(g, color, 9.5, [[55, 52], [58.5, 72], [80, 72]], 'butt');
  area(g, color, [[76, 67.3], [84, 69], [88.5, 76.7], [58, 76.7]]);
}

function exit(g: Pen, way: 1 | -1): void {
  area(g, GREEN, square(100, 50));
  g.save();
  if (way > 0) g.transform(-1, 0, 0, 1, 100, 0);
  area(g, WHITE, [[6, 25], [20.5, 10.5], [27, 10.5], [16.6, 21], [43, 21], [43, 29], [16.6, 29], [27, 39.5], [20.5, 39.5]]);
  g.transform(0.46, 0, 0, 0.46, 50, 2);
  runner(g, WHITE);
  area(g, WHITE, [[19, 4], [79, 4], [79, 90], [85, 96], [25, 96], [19, 90]]);
  g.beginPath();
  g.rect(19, 4, 60, 90);
  g.clip();
  runner(g, GREEN);
  g.restore();
}

export const PICTOGRAMS: Readonly<Record<string, (g: Pen) => void>> = { robot, entry, helmet, eyes, left: (g) => exit(g, -1), right: (g) => exit(g, 1) };
