/** Hair as a cap from the hairline to the crown, and what is tied at the back; in the frame of the head. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { inPart } from '../clothes/folds';
import { type Field, reach, through } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';
import { type Hoop, tube } from '../mesh/tube';
import { ease } from './follow';

export interface HairCut {
  /** Heights of the hairline (m) at turns round the head, in degrees from the middle of the face. */
  line: readonly (readonly [turn: number, height: number])[];
  /** How thick it is: on top, at the sides and behind (m). */
  top: number;
  side: number;
  back: number;
  /** It hangs straight down from the widest part of the head and covers the ears. */
  falls?: boolean;
  /** Down the middle, from the forehead to the crown. */
  parted?: boolean;
}

export const CUTS = {
  short: { line: [[0, 0.083], [18, 0.0835], [33, 0.08], [45, 0.065], [54, 0.044], [60, 0.018], [66, -0.004], [74, -0.008], [80, 0.012], [87, 0.036], [103, 0.036], [112, 0.008], [122, -0.028], [140, -0.047], [180, -0.052]], top: 0.018, side: 0.0075, back: 0.01 },
  crop: { line: [[0, 0.081], [18, 0.083], [33, 0.083], [45, 0.069], [54, 0.047], [60, 0.02], [66, 0.002], [74, 0], [80, 0.014], [87, 0.036], [103, 0.036], [112, 0.01], [122, -0.024], [140, -0.042], [180, -0.047]], top: 0.0065, side: 0.0035, back: 0.004 },
  thin: { line: [[0, 0.092], [14, 0.1], [26, 0.104], [38, 0.088], [48, 0.06], [57, 0.03], [64, 0.002], [74, -0.004], [80, 0.014], [87, 0.036], [103, 0.036], [112, 0.008], [122, -0.026], [140, -0.045], [180, -0.05]], top: 0.007, side: 0.006, back: 0.0075 },
  tied: { line: [[0, 0.085], [18, 0.083], [33, 0.074], [45, 0.057], [54, 0.037], [62, 0.018], [70, 0.004], [77, 0.008], [84, 0.03], [90, 0.037], [103, 0.036], [112, 0.008], [122, -0.028], [140, -0.05], [180, -0.055]], top: 0.0135, side: 0.009, back: 0.0125 },
  bob: { line: [[0, 0.1], [9, 0.09], [18, 0.073], [27, 0.05], [35, 0.022], [42, -0.014], [49, -0.05], [56, -0.068], [80, -0.074], [120, -0.079], [180, -0.08]], top: 0.0165, side: 0.0135, back: 0.0175, falls: true, parted: true },
} as const satisfies Record<string, HairCut>;

const TURNS = [0, 9, 18, 27, 36, 45, 53, 60, 66, 72, 79, 87, 96, 105, 114, 124, 136, 150, 165, 180], UP = [0, 0.03, 0.08, 0.17, 0.28, 0.4, 0.52, 0.64, 0.76, 0.87, 0.95];
const O: Vec3 = [-0.01, 0, 0.03];
const EDGE = [0, 0.45, 0.8, 0.96];

/** Whether the hair of a cut lies over this place of the head, a finger in from its edge. */
export function underHair({ line }: HairCut): (p: Vec3) => boolean {
  const at = through(line.map(([t]) => t), line.map(([, z]) => z));
  return ([x, y, z]) => z > at((Math.atan2(Math.abs(y), x - O[0]) * 180) / Math.PI) + 0.021;
}

/** The cap; under a helmet it ends at `below`. */
export function hair<P extends string>(sheet: Sheet<P>, f: Field, cut: HairCut, place: (p: Vec3) => Vec3, follow: Follow, paint: P, below = Infinity): void {
  const line = through(cut.line.map(([t]) => t), cut.line.map(([, z]) => z)), flat = below < Infinity ? 0.6 : 1, heights: number[][] = [];
  const rows = UP.map((up, r) => TURNS.map((deg, c) => {
    const turn = (deg * Math.PI) / 180, z = line(deg), low = Math.atan2(z - O[2], 0.088), e = low + (Math.PI / 2 - low) * up, k = Math.cos(e), wave = 1 + 0.13 * Math.sin(1.7 * c + 0.9 * r) * Math.sin(0.8 * c - 1.3 * r);
    const around = cut.side + (cut.back - cut.side) * ease((deg - 90) / 60) + (cut.top - cut.side) * ease((60 - deg) / 50), thick = (r ? (around + (cut.top - around) * ease((e - 0.35) / 0.8)) * wave * (EDGE[r] ?? 1) * flat * (cut.parted ? 1 - 0.6 * ease((10 - deg) / 10) * ease((1.02 - UP[r]) / 0.2) : 1) : -0.002);
    const out = (d: Vec3) => reach(f, O, d, 0.09) + thick, side = deg === 180 || !deg ? 0 : Math.sin(turn);
    let p: Vec3 = [0, 0, 0];
    if (cut.falls && e < -0.15) {
      const far = out([Math.cos(turn) * 0.989, side * 0.989, -0.15]) * 0.989, height = O[2] - 0.0135 + (z - O[2] + 0.0135) * ((-0.15 - e) / (-0.15 - low)), tuck = 1 - 0.1 * ease((-0.03 - height) / 0.06);
      p = [O[0] + far * tuck * Math.cos(turn), far * tuck * side, height];
    } else {
      const d: Vec3 = [k * Math.cos(turn), k * side, Math.sin(e)], q = out(d);
      p = [O[0] + q * d[0], q * d[1], O[2] + q * d[2]];
    }
    (heights[r] ??= []).push(p[2]);
    return sheet.point(place(p), follow, (r < 2 || (cut.parted && !c && UP[r] < 0.9) ? 0.8 : 1) * (0.93 + 0.13 * Math.sin(2.6 * c + 0.5 * r)));
  }));
  const uv = (r: number, c: number) => inPart('hair', [TURNS[c] / 180, UP[r]]);
  sheet.weave(rows, (r, c) => (heights[r][c] < below ? paint : null), uv);
  if (cut.falls) sheet.weave([rows[0].map((id) => sheet.point([sheet.at[id][0] * 0.9, sheet.at[id][1] * 0.8, sheet.at[id][2] + 0.03], follow, 0.4)), rows[0]], (_, c) => (TURNS[c] > 50 ? paint : null));
  if (below < Infinity) return;
  const crown = sheet.point(place([O[0], 0, O[2] + reach(f, O, [0, 0, 1], 0.1) + cut.top]), follow), last = rows[rows.length - 1], n = UP.length - 1;
  for (let c = 0; c + 1 < last.length; c++) sheet.face(paint, [last[c], last[c + 1], crown], [uv(n, c), uv(n, c + 1), inPart('hair', [TURNS[c] / 180, 1])]);
}

/** A bun, or a tail that hangs down to the shoulders; made whole, not as one half. */
const KNOTS = {
  bun: { from: [-0.112, 0, 0.052], line: [[0, 0.02], [0.006, 0.031], [0.017, 0.0375], [0.03, 0.036], [0.042, 0.028], [0.049, 0.015]], down: [0.35, 0.3, 0.25, 0.2, 0.15, 0.1] },
  tail: { from: [-0.108, 0, 0.05], line: [[0, 0.014], [0.008, 0.017], [0.022, 0.024], [0.045, 0.0275], [0.08, 0.027], [0.12, 0.0235], [0.155, 0.0165], [0.18, 0.008]], down: [0, -0.35, -0.95, -1.35, -1.5, -1.52, -1.5, -1.5] },
} as const;

export function knot<P extends string>(sheet: Sheet<P>, kind: keyof typeof KNOTS, place: (p: Vec3) => Vec3, follow: Follow, paint: P): void {
  const { from, line, down } = KNOTS[kind], k = Math.hypot(...place([1, 0, 0]).map((v, i) => v - place([0, 0, 0])[i]));
  let at: Vec3 = [...from], before = 0;
  const hoops = line.map(([s, r], i): Hoop => {
    const e = down[i], d: Vec3 = [-Math.cos(e), 0, Math.sin(e)], step = s - before;
    at = [at[0] + d[0] * step, 0, at[2] + d[2] * step];
    before = s;
    return { at: place(at), one: [0, 1, 0], two: [-d[2], 0, d[0]], a: r * k, b: r * k * (kind === 'tail' ? 0.8 : 1) };
  });
  const last = down[down.length - 1], end: Vec3 = [at[0] - 0.006 * Math.cos(last), 0, at[2] + 0.006 * Math.sin(last)], n = hoops.length - 1;
  tube(sheet, hoops, 12, () => follow, paint, place(end), (r, c) => inPart('hair', [c / 12, r / n]));
}
