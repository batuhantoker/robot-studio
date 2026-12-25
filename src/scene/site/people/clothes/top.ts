/** What is worn on the trunk and the arms, as one skin from the hem to the neck and down the left arm; the right half is its mirror. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { ARM, type Body, arm, armLength, jointsOf, sizeOf, trunk } from '../body/measures';
import { even } from '../mesh/even';
import { type Field, join, loft, onto, reach } from '../mesh/field';
import { ease, type Follows } from '../body/follow';
import { inPart } from './folds';
import { turned } from '../../../../core/site/frames';
import type { Sheet, Uv } from '../mesh/sheet';

/** Columns of the half trunk from the middle of the front to that of the back, those the armhole lies between, and its rows. */
export const HALF = 16, FRONT = 6, BACK = 10, HOLE = 5;
/** Points round the armhole and the sleeve: it is 18 points long, by 20 degrees each. */
export const ROUND = 18;

export interface Cut {
  /** Height of the hem above the floor, in parts of the body's height. */
  hem: number;
  /** How loose it is (m) from the hips, 0, to the neck, 1; and along the arm from the shoulder, 0, to the wrist, 1. */
  loose(up: number): number;
  looseArm(t: number): number;
  /** Where the sleeve ends, in parts of the arm's length. */
  sleeve: number;
  rows: number;
  sleeveRows: number;
}

export interface Sewn {
  field: Field;
  /** From the hem up; -1 where the armhole is. */
  grid: number[][];
  /** From the armhole down, each closed. */
  sleeve: number[][];
  /** The first row of the armhole in `grid`, where the armhole is and what it goes round. */
  hole: number;
  rim: Vec3[];
  middle: Vec3;
}

/** How far the middle of the arm is ahead of the line from shoulder to wrist: it is a little bent. */
const bend = (t: number): number => 0.012 * t - 0.022 * Math.sin(Math.PI * Math.min(Math.max(t, 0), 1));
const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** An armhole: `ROUND` points upright round the shoulder, the third one lowest, then ahead, up and back; none further off than `most` (m). */
export function armhole(f: Field, [x, y, z]: Vec3, s: number, most: number): Vec3[] {
  return Array.from({ length: ROUND }, (_, i): Vec3 => {
    const a = ((i - 2) * 2 * Math.PI) / ROUND, d: Vec3 = [Math.sin(a), 0, -Math.cos(a)], r = Math.min(reach(f, [x, y, z], d, 0.07 * s), most), p: Vec3 = [x + r * d[0], y, z + r * d[2]];
    // In something wide the way down goes on to the hips: there the armhole is out at its side.
    return r < most ? p : [p[0], y + reach(f, p, [0, 1, 0], 0.03 * s), p[2]];
  });
}

/** `under` is the surface of what it is worn over at the hips. */
export function sew<P extends string>(sheet: Sheet<P>, b: Body, cut: Cut, follows: Follows, under: Field, paint: (part: 'trunk' | 'sleeve', row: number, column: number) => P | null): Sewn {
  const s = sizeOf(b), j = jointsOf(b), long = armLength(b), { rings, frame } = arm(b, cut.looseArm);
  const body = trunk(b, cut.loose), [low0, ...lowest] = body[0];
  // Cloth hangs on below the hips.
  const trunkField = loft([[low0 - 0.15 * s, ...lowest], ...body]), armField = loft(rings, frame), belt = j.waist[2] - 0.02 * s;
  // The cloth under the arm; a fuller body needs less to be without a gap there.
  const web = (0.08 - 0.032 * Math.max(b.full, 0)) * s;
  const field: Field = (x, y, z) => {
    const d = join(trunkField(x, y, z), armField(x, y, z), web);
    return z < belt ? join(d, under(x, y, z) - 0.007, 0.012) : d;
  };
  const put = (p: Vec3) => sheet.point(p, []);
  /** A point at a height, seen from the middle of the trunk at an angle from ahead. */
  const at = (turn: number, z: number): Vec3 => {
    const o: Vec3 = [-0.012 * s, 0, z], d: Vec3 = [Math.cos(turn), Math.sin(turn), 0], r = reach(field, o, d, reach(trunkField, o, d, 0.13 * s));
    return [o[0] + r * d[0], d[1] < 1e-9 ? 0 : r * d[1], z];
  };
  const turnOf = ([x, y]: Vec3) => Math.atan2(y, x + 0.012 * s);
  /** On the sleeve, so far along the arm, at an angle from its inner side by way of ahead. */
  const onArm = (t: number, turn: number): Vec3 => {
    const c = -Math.cos(turn), k = Math.sin(turn), d: Vec3 = [k, c * ARM.left[1], c * ARM.left[2]];
    const o: Vec3 = [j.shoulder[0] + bend(t / long) * s, j.shoulder[1] + ARM.along[1] * t, j.shoulder[2] + ARM.along[2] * t], own = reach(armField, o, d, 0.05 * s);
    // Under the arm the way out would lead through the trunk.
    const r = Math.min(reach(field, o, d, own), own + 0.012 * s);
    return [o[0] + r * d[0], o[1] + r * d[1], o[2] + r * d[2]];
  };

  // The armhole goes down from the bone at the end of the shoulder to under the arm.
  const middle: Vec3 = [j.shoulder[0] - 0.004 * s, j.shoulder[1] + 0.006 * s, j.shoulder[2] - 0.012 * s];
  const hole = armhole(field, middle, s, 0.112 * s).map(put);
  const holeAt = (r: number, c: number) => hole[c <= FRONT ? 4 + r : c >= BACK ? (18 - r) % ROUND : r ? 9 + c - FRONT : 4 - (c - FRONT)];

  // Rows of the armhole: from the middle of the front and of the back to its two sides.
  const low = j.shoulder[2] - 0.155 * s, high = j.shoulder[2] - 0.03 * s, grid: number[][] = [];
  const holeRow = (r: number): number[] => {
    const z = low + ((high - low) * r) / HOLE;
    return Array.from({ length: HALF + 1 }, (_, c) => {
      if (c >= FRONT && c <= BACK) return c === FRONT || c === BACK || r === 0 || r === HOLE ? holeAt(r, c) : -1;
      const front = c < FRONT, side = sheet.at[holeAt(r, front ? FRONT : BACK)], t = front ? c / FRONT : (HALF - c) / (HALF - BACK);
      const o: Vec3 = [-0.012 * s, side[1] * t, z + (side[2] - z) * ease(t)], far = reach(field, o, [front ? 1 : -1, 0, 0], 0.1 * s);
      return put([o[0] + (front ? far : -far), o[1], o[2]]);
    });
  };
  const holeRows = Array.from({ length: HOLE + 1 }, (_, r) => holeRow(r));
  const hem = cut.hem * b.tall + 0.028;
  for (let r = 0; r < cut.rows; r++) {
    grid.push(holeRows[0].map((id, c) => {
      const to = sheet.at[id], t = r / cut.rows, a = (Math.PI * c) / HALF;
      return put(at(a + (turnOf(to) - a) * t, hem + (to[2] - hem) * t));
    }));
  }
  grid.push(...holeRows);

  // Over the shoulders to the neck.
  const neck = Array.from({ length: HALF + 1 }, (_, c): Vec3 => {
    const a = (Math.PI * c) / HALF, z = j.neck[2] + (0.0158 - 0.0325 * Math.cos(a) - 0.0182 * Math.cos(2 * a)) * s, o: Vec3 = [-0.04 * s, 0, z], d: Vec3 = [Math.cos(a), Math.sin(a), 0], r = reach(field, o, d, 0.06 * s);
    return [o[0] + r * d[0], c % HALF ? r * d[1] : 0, z];
  });
  const over = 3, last = holeRows[HOLE];
  for (let r = 1; r <= over; r++) grid.push(neck.map((n, c) => {
    const p = onto(field, between(sheet.at[last[c]], n, r / over));
    return put(c % HALF ? p : [p[0], 0, p[2]]);
  }));

  // Along the arm: slanted rows out of the armhole first, then square to it.
  const sleeve = [hole], end = cut.sleeve * long, square = 0.165 * s + 1.2 * cut.looseArm(0.2), slanted = 6;
  const start = hole.map((id) => {
    const [x, y, z] = sheet.at[id], v: Vec3 = [x - j.shoulder[0], y - j.shoulder[1], z - j.shoulder[2]];
    return { t: follows.alongArm(sheet.at[id]), turn: Math.atan2(v[0], -(v[1] * ARM.left[1] + v[2] * ARM.left[2])) };
  });
  for (let r = 1; r <= cut.sleeveRows; r++) {
    const even = square + ((end - square) * (r - slanted)) / (cut.sleeveRows - slanted);
    sleeve.push(start.map((from, i) => {
      // Closest together on the shoulder, where it is roundest.
      const k = (r / slanted) ** (1.2 - 0.2 * Math.cos(((i - 2) * 2 * Math.PI) / ROUND)), t = k < 1 ? from.t + (square - from.t) * k : even, full = ((i - 2) * 2 * Math.PI) / ROUND, turn = k < 1 ? from.turn + turned(full - from.turn) * k : full;
      return put(onArm(t, turn));
    }));
  }

  const uvTrunk = (r: number, c: number): Uv => inPart('trunk', [0.5 + c / HALF / 2, r / (grid.length - 1)]), uvSleeve = (r: number, c: number): Uv => inPart('sleeve', [c / ROUND, (r / cut.sleeveRows) * cut.sleeve]);
  sheet.weave(grid, (r, c) => (r >= cut.rows && r < cut.rows + HOLE && c >= FRONT && c < BACK ? null : paint('trunk', r, c)), uvTrunk);
  const down = sleeve.map((ring) => [...ring, ring[0]]).reverse();
  sheet.weave(down, (r, c) => paint('sleeve', cut.sleeveRows - 1 - r, c), (r, c) => uvSleeve(cut.sleeveRows - r, c));
  const loose = [...grid.slice(cut.rows - 2, -1).flat(), ...sleeve.slice(0, slanted).flat()].filter((i) => i >= 0);
  // Closest together where the shoulder turns down into the arm.
  even(sheet, new Set(loose), [grid, down], field, 6, (p) => 1 + 0.5 * Math.exp(-(((follows.alongArm(p) / s - 0.015) / 0.045) ** 2)));
  // How a point bends depends on how far it is from the armhole.
  const rim = hole.map((i) => sheet.at[i]), far = ([x, y, z]: Vec3) => Math.min(...rim.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c)));
  for (const i of grid.flat()) if (i >= 0) sheet.follow[i] = follows.top(sheet.at[i], -far(sheet.at[i]));
  // A short sleeve is over soon under the arm, but its end goes with the arm all the way.
  sleeve.slice(1).forEach((ring, r) => ring.forEach((i) => (sheet.follow[i] = follows.top(sheet.at[i], Math.max(far(sheet.at[i]), (0.12 * s * (r + 1)) / cut.sleeveRows)))));
  return { field, grid, sleeve, hole: cut.rows, rim, middle };
}
