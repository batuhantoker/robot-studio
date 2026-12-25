/** What the lathe makes of a bar: a stepped shaft with a groove, a taper and a bore. */
import type { Vec3 } from '../../../math/linear/vec';
import type { Line } from '../cnc/program';

/** The finished part (m), by heights over the bar's underside: its contour from the end to the jaws as [height, radius], a groove, and the bore. */
export const SHAFT = {
  raw: 0.027,
  high: 0.1,
  top: 0.098,
  foot: 0.042,
  contour: [
    [0.098, 0.0123], [0.0968, 0.0135], [0.084, 0.0135], [0.0755, 0.019], [0.0636, 0.019], [0.0625, 0.0195], [0.062, 0.0206], [0.062, 0.0232], [0.0612, 0.024], [0.042, 0.024],
  ],
  groove: { from: 0.05, to: 0.054, r: 0.0205 },
  bore: { r: 0.007, floor: 0.058 },
} as const;

/** Where the tip of each tool is from the middle of the turret's face, outwards and ahead (m): for roughing, the drill, for finishing, and for the groove, which is `wide`. */
export const TOOLS = [{ out: 0.2095, ahead: 0.006 }, { out: 0.19, ahead: 0.09 }, { out: 0.2095, ahead: 0.006 }, { out: 0.2095, ahead: 0.006, wide: 0.003 }] as const;
export const DRILL = 1;

/** The turret at rest: its middle from the spindle's axis, and its face from the bar's underside (m). */
export interface Rest {
  off: number;
  high: number;
}

/** The depths it is roughed to, one after the other, and what is left for the finishing tool (m). */
const DEPTHS = [0.0245, 0.022, 0.0195, 0.0168, 0.014] as const, LEFT = 0.0004;
/** Beside the end of the bar. */
const FREE = SHAFT.high + 0.0015;

/** How thick the finished part is at a height, without its groove. */
export function radiusAt(z: number): number {
  const { contour } = SHAFT, i = contour.findIndex(([h]) => h <= z);
  if (i <= 0) return i ? SHAFT.raw : contour[0][1];
  const [[h0, r0], [h1, r1]] = [contour[i - 1], contour[i]];
  return h0 === h1 ? Math.max(r0, r1) : r0 + ((r1 - r0) * (h0 - z)) / (h0 - h1);
}

/** How far down a cut to this radius may go. */
function stop(r: number): number {
  let z: number = SHAFT.top;
  while (z > SHAFT.foot && radiusAt(z) + LEFT <= r) z -= 0.0001;
  return z + LEFT;
}

/** Lines end where the turret is then: its middle from the spindle's axis, 0, and its face from the bar's underside. */
export function turning({ off, high }: Rest): Line[] {
  const lines: Line[] = [], { raw, top, contour, groove, bore, foot } = SHAFT, away: Vec3 = [off - 0.06, 0, high - 0.08];
  let tool = 0;
  /** With its tip at a height and a radius. */
  const go = (how: Line['how'], z: number, r: number, feed?: number) => lines.push({ to: [TOOLS[tool].out + r, 0, z + TOOLS[tool].ahead], how, tool, ...(feed && { feed }) });
  const change = (next: number) => {
    lines.push({ to: away, how: 'over', tool });
    tool = next;
    lines.push({ to: away, how: 'change', tool });
  };

  go('over', top, raw + 0.003);
  go('cut', top, -0.0004);
  go('over', FREE, 0);
  for (const r of DEPTHS) {
    const end = stop(r);
    go('over', FREE, r);
    go('cut', end, r);
    go('cut', end + 0.0006, r + 0.003, 2);
    go('over', FREE, r + 0.003);
  }

  change(DRILL);
  go('over', FREE, 0);
  for (const depth of [0.084, 0.07, bore.floor]) {
    go('cut', depth, 0, 0.5);
    go('over', FREE, 0);
    if (depth > bore.floor) go('over', depth + 0.0008, 0);
  }

  change(2);
  go('over', FREE, contour[0][1] - 0.0035);
  for (const [z, r] of contour) go('cut', z, r, 0.5);
  go('cut', foot, raw + 0.001, 0.5);
  go('over', foot + 0.001, raw + 0.006);

  change(3);
  go('over', groove.from, raw);
  for (const z of [groove.from, groove.to - TOOLS[3].wide]) {
    go('over', z, contour[9][1] + 0.0008);
    go('cut', z, groove.r, 0.2);
    go('cut', z, contour[9][1] + 0.0008, 1.5);
  }
  go('over', groove.from, raw + 0.006);

  change(0);
  lines.push({ to: [off, 0, high], how: 'over', tool });
  return lines;
}
