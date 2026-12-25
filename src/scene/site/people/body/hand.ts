/** The left hand, as it hangs: palm to the body, thumb ahead, fingers a little bent. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { BONE } from '../bones';
import { ARM, type Body, jointsOf, sizeOf, typical } from './measures';
import { egg, join, loft, reach } from '../mesh/field';
import { across } from './follow';
import type { Follow, Sheet } from '../mesh/sheet';
import { type Hoop, tube } from '../mesh/tube';

/** In the hand's own frame: along the fingers from the wrist, toward the thumb, out of the palm; for a hand 0.193 long. */
const KNUCKLES: readonly { from: Vec3; long: number; thick: number; bent: number; spread: number }[] = [
  { from: [0.09, 0.0295, 0.001], long: 0.089, thick: 0.0094, bent: 14, spread: 5 },
  { from: [0.094, 0.0088, 0], long: 0.098, thick: 0.0096, bent: 18, spread: 1 },
  { from: [0.09, -0.0122, 0.0005], long: 0.09, thick: 0.009, bent: 22, spread: -3 },
  { from: [0.082, -0.0312, 0.002], long: 0.071, thick: 0.0079, bent: 27, spread: -8 },
];
const PALM = loft([
  [-0.07, 0, 0, 0.0235, 0.0235, 0.029, 0.028, 2.1], [-0.03, 0, 0, 0.0205, 0.0205, 0.0285, 0.0275, 2.1], [0, 0, 0, 0.0195, 0.0185, 0.0285, 0.0275, 2.2], [0.025, 0.0005, 0, 0.019, 0.0165, 0.034, 0.033, 2.3], [0.055, 0.0005, 0, 0.0165, 0.0145, 0.0405, 0.038, 2.5],
  [0.08, 0.001, 0, 0.0145, 0.0125, 0.0415, 0.0405, 2.6], [0.097, 0.0015, 0, 0.0115, 0.011, 0.0395, 0.0395, 2.6], [0.108, 0.002, 0, 0.0075, 0.0075, 0.035, 0.036, 2.4], [0.112, 0.002, 0, 0.002, 0.002, 0.028, 0.03, 2.2],
], { from: [0, 0, 0], ahead: [0, 0, 1], left: [0, 1, 0], along: [1, 0, 0] });
const HEEL = egg([0.034, 0.0225, 0.0085], [0.034, 0.0155, 0.0135]), EDGE = egg([0.04, -0.022, 0.0065], [0.034, 0.0135, 0.0115]);

/** Points round the wrist: from ahead by way of the side of the palm. */
export const PALM_ROUND = 14;
export const handSize = (b: Body): number => (typical(b).hand / 0.193) * sizeOf(b);

/** From the hand's own frame to the body's. */
export function handPlace(b: Body): (p: Vec3) => Vec3 {
  const { wrist } = jointsOf(b), k = handSize(b), { along, left } = ARM;
  return ([x, y, z]) => [wrist[0] + y * k, wrist[1] + (x * along[1] - z * left[1]) * k, wrist[2] + (x * along[2] - z * left[2]) * k];
}

const turnedDown = (a: number): Vec3 => [Math.cos(a), 0, Math.sin(a)];

/** `arm` are rows of points down to it, for an arm that is bare and has a paint of its own. */
export function hand<P extends string>(sheet: Sheet<P>, b: Body, paint: P, thick = 0, arm: readonly number[][] = [], skin = paint): void {
  const place = handPlace(b), round = PALM_ROUND, thicker = 1 + thick / 0.009;
  const palm = (x: number, y: number, z: number) => join(PALM(x, y, z), join(HEEL(x, y, z), EDGE(x, y, z), 0.01), 0.014) - thick;
  const wrist = (x: number): Follow => {
    const share = Math.min(Math.max((x + 0.022) / 0.03, 0), 1);
    return [[BONE.hand, share], [BONE.turn, 1 - share]];
  };
  // The palm is seen from its middle line; its far end goes in under the fingers.
  const rows = [arm.length ? -0.03 : -0.06, -0.012, 0.004, 0.02, 0.036, 0.052, 0.068, 0.083, 0.096, 0.106, 0.1115].map((x) => Array.from({ length: round }, (_, c) => {
    const a = (2 * Math.PI * c) / round, d: Vec3 = [0, Math.cos(a), Math.sin(a)], r = reach(palm, [x, 0, 0.002], d, 0.02);
    return sheet.point(place([x, r * d[1], 0.002 + r * d[2]]), wrist(x));
  }));
  sheet.weave([...arm, ...rows].map((r) => [...r, r[0]]), (r) => (r + 1 < arm.length ? skin : paint));

  for (const { from, long, thick: r, bent, spread } of KNUCKLES) finger(sheet, place, from, long, r * thicker, (bent * Math.PI) / 180, (spread * Math.PI) / 180, paint);
  thumb(sheet, place, thicker, paint);
}

function finger<P extends string>(sheet: Sheet<P>, place: (p: Vec3) => Vec3, from: Vec3, long: number, thick: number, bent: number, spread: number, paint: P): void {
  // Three bones, each a little more bent than the one before; the first joint lies in the palm.
  const parts = [0.47, 0.29, 0.24].map((p) => p * long), hoops: Hoop[] = [], shares: Follow[] = [];
  let p: Vec3 = from, a = bent;
  const side: Vec3 = [-Math.sin(spread), Math.cos(spread), 0];
  const add = (q: Vec3, turn: number, r: number, flat: number, s: number) => {
    const d = turnedDown(turn), along: Vec3 = [d[0] * Math.cos(spread), d[0] * Math.sin(spread), d[2]];
    const out: Vec3 = [along[1] * side[2] - along[2] * side[1], along[2] * side[0] - along[0] * side[2], along[0] * side[1] - along[1] * side[0]];
    hoops.push({ at: q, one: side, two: out, a: r, b: r * flat, under: r * flat });
    const [, , rest] = across(s - parts[0], 0.001, 0.011), [palm, , out2] = across(s, 0.012, 0.016);
    shares.push([[BONE.hand, palm + (1 - palm - out2) * 0.5], [BONE.fingers, (out2 + (1 - palm - out2) * 0.5) * (1 - rest)], [BONE.tips, out2 * rest]]);
  };
  const step = (d: number): Vec3 => [p[0] + d * Math.cos(a) * Math.cos(spread), p[1] + d * Math.cos(a) * Math.sin(spread), p[2] + d * Math.sin(a)];
  let s = 0;
  parts.forEach((l, i) => {
    const r = thick * [1.03, 0.97, 0.88][i], next = a + bent * [1.25, 0.7, 0][i];
    if (!i) add(step(-0.004), a, r * 0.94, 0.98, -0.004);
    if (!i) add(step(l * 0.3), a, r * 1.04, 1, l * 0.3);
    add(step(l * (i ? 0.45 : 0.62)), a, r * 0.96, 0.95, s + l * (i ? 0.45 : 0.62));
    p = step(l);
    s += l;
    if (i < 2) add(p, (a + next) / 2, thick * [1.02, 0.95][i], 0.98, s);
    a = next;
  });
  // The tip is round; `p` is its very end.
  const last = parts[2], d = turnedDown(a), tip = p, back = (l: number): Vec3 => [tip[0] - l * d[0] * Math.cos(spread), tip[1] - l * d[0] * Math.sin(spread), tip[2] - l * d[2]];
  p = back(last * 0.2);
  add(p, a, thick * 0.72, 0.86, long - last * 0.2);
  tube(sheet, hoops.map((h) => frame(h, place)), 7, (i) => shares[i], paint, place(tip));
}

/** A hoop of the hand's frame in the body's. */
function frame(h: Hoop, place: (p: Vec3) => Vec3): Hoop {
  const o = place(h.at), turn = (v: Vec3): Vec3 => {
    const p = place([h.at[0] + v[0], h.at[1] + v[1], h.at[2] + v[2]]);
    return [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
  };
  return { ...h, at: o, one: turn(h.one), two: turn(h.two) };
}

function thumb<P extends string>(sheet: Sheet<P>, place: (p: Vec3) => Vec3, thicker: number, paint: P): void {
  const line: readonly (readonly [Vec3, number, number])[] = [
    [[0.016, 0.02, 0.005], 0.012, 0], [[0.034, 0.0345, 0.0115], 0.0138, 0.3], [[0.05, 0.0445, 0.016], 0.0122, 0.75], [[0.064, 0.0515, 0.0185], 0.0113, 1], [[0.078, 0.0562, 0.0205], 0.0106, 1], [[0.09, 0.0587, 0.0222], 0.0108, 1], [[0.1015, 0.0601, 0.024], 0.0098, 1], [[0.109, 0.0606, 0.0253], 0.0068, 1],
  ];
  const hoops = line.map(([at, r], i): Hoop => {
    const a = line[Math.max(i - 1, 0)][0], b = line[Math.min(i + 1, line.length - 1)][0], n = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d: Vec3 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n, (b[2] - a[2]) / n];
    const m = Math.hypot(d[0], d[1]), one: Vec3 = [-d[1] / m, d[0] / m, 0], two: Vec3 = [d[1] * one[2] - d[2] * one[1], d[2] * one[0] - d[0] * one[2], d[0] * one[1] - d[1] * one[0]];
    return { at, one, two, a: r * thicker, b: r * 0.92 * thicker };
  });
  tube(sheet, hoops.map((h) => frame(h, place)), 7, (i) => [[BONE.hand, 1 - line[i][2]], [BONE.thumb, line[i][2]]], paint, place([0.1125, 0.0607, 0.0262]));
}
