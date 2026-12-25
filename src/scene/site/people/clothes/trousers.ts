/** The left half of the trousers: round the hips from the waistband to the seam between the legs, then down the leg; the right half is its mirror. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Body, CROTCH, SOLE, leg, sizeOf, trunk } from '../body/measures';
import { even } from '../mesh/even';
import { type Field, type Ring, join, loft, reach, through } from '../mesh/field';
import { type Follows, ease } from '../body/follow';
import type { Sheet, Uv } from '../mesh/sheet';
import { inPart } from './folds';

/** Points from the middle of the front round the outer side to that of the back, and round the whole leg. */
export const OUTER = 12, WHOLE = 18;

/** The surface of both legs and the hips over them. */
export interface LegsField {
  field: Field;
  one: Field;
  hips: Field;
  /** The middle of the leg at a height. */
  axis(z: number): readonly [number, number];
  /** Height of the seam between the legs. */
  seam: number;
}

/** Close to the body under what is worn on top. */
export function legsField(b: Body, loose: (up: number) => number): LegsField {
  const s = sizeOf(b), rings = leg(b, loose), at = rings.map((r) => r[0]), u = through(at, rings.map((r) => r[1])), v = through(at, rings.map((r) => r[2]));
  const one = loft(rings), hips = loft(seat(trunk(b, (up) => (0.01 - 0.02 * ease(up / 0.2)) * s), s)), seam = CROTCH * b.tall + SOLE;
  const field: Field = (x, y, z) => {
    const legs = join(one(x, y, z), one(x, -y, z), 0.03 * s);
    return z > seam - 0.09 * s ? join(legs, hips(x, y, z), 0.05 * s) : legs;
  };
  return { field, one, hips, axis: (z) => [u(z), v(z)], seam };
}

export interface Trousers {
  /** From the hem up, each closed round the leg. */
  leg: number[][];
  /** From the seam up, from the middle of the front to that of the back. */
  hips: number[][];
}

/** `paint` gets the height in parts of the body's height, and the column from the middle of the front. */
export function trousers<P extends string>(sheet: Sheet<P>, b: Body, follows: Follows, { field, one, hips: hipsField, axis, seam }: LegsField, waist: number, hem: number, paint: (up: number, column: number) => P): Trousers {
  const s = sizeOf(b), [seamAhead, seamAside] = axis(seam);
  const put = (p: Vec3) => sheet.point(p, follows.leg(p));
  const round = (turn: number, z: number, guess: Field): Vec3 => {
    const o: Vec3 = [-0.012 * s, 0, z], d: Vec3 = [Math.cos(turn), Math.sin(turn), 0], r = reach(field, o, d, reach(guess, o, d, 0.12 * s));
    return [o[0] + r * d[0], d[1] < 1e-9 ? 0 : r * d[1], z];
  };

  // Round the hips, the lowest row a little above the seam; that row goes on between the legs from the back to the front.
  const hips: number[][] = [], over = 5;
  for (let r = 0; r <= over; r++) {
    const low = seam + 0.05 * s, z = low + ((waist - low) * r) / over;
    hips.push(Array.from({ length: OUTER + 1 }, (_, c) => put(round((Math.PI * c) / OUTER, z, hipsField))));
  }
  const back = sheet.at[hips[0][OUTER]], front = sheet.at[hips[0][0]], o: Vec3 = [-0.01 * s, 0, seam + 0.09 * s];
  const angle = (p: Vec3) => Math.atan2(p[2] - o[2], p[0] - o[0]), a0 = angle(back) + (angle(back) > 0 ? -2 * Math.PI : 0), a1 = angle(front);
  const between = Array.from({ length: WHOLE - OUTER - 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * (i + 1)) / (WHOLE - OUTER), d: Vec3 = [Math.cos(a), 0, Math.sin(a)], r = reach(field, o, d, 0.09 * s);
    return put([o[0] + r * d[0], 0, o[2] + r * d[2]]);
  });
  const top = [...hips[0], ...between];

  // Down the leg: the points leave the places the seam gives them and spread evenly.
  const rows = heights(b, Math.min(...between.map((i) => sheet.at[i][2])) - 0.012 * s, hem), down: number[][] = [top];
  const start = top.map((i) => Math.atan2(sheet.at[i][1] - seamAside, sheet.at[i][0] - seamAhead));
  rows.forEach((z) => {
    const t = ease((seam - z) / (0.16 * s)), from: Vec3 = [...axis(z), z];
    down.push(start.map((a, c) => {
      const open = a < (c > 6 ? 0 : -Math.PI) ? a + 2 * Math.PI : a, full = ((c - 6) * 2 * Math.PI) / WHOLE + Math.PI / 2, turn = open + (full - open) * t;
      const d: Vec3 = [Math.cos(turn), Math.sin(turn), 0], r = reach(field, from, d, reach(one, from, d, 0.08 * s));
      return put([from[0] + r * d[0], Math.max(from[1] + r * d[1], 0.0015), z]);
    }));
  });
  const closed = down.map((ring) => [...ring, ring[0]]).reverse(), upTo = (id: number) => sheet.at[id][2] / b.tall;
  const tall = (z: number) => (z - hem) / (waist - hem), uvLeg = (r: number, c: number): Uv => inPart('leg', [c / WHOLE, tall(sheet.at[closed[r][c]][2])]), uvHips = (r: number, c: number): Uv => inPart('leg', [c / WHOLE, tall(sheet.at[hips[r][c]][2])]);
  sheet.weave(closed, (r, c) => paint(upTo(closed[r][c]), c), uvLeg);
  sheet.weave(hips, (r, c) => paint(upTo(hips[r][c]), c), uvHips);
  const spread = new Set([...hips.slice(0, 4).flat(), ...between, ...down.slice(1, 5).flat()]);
  even(sheet, spread, [closed, hips], field, 4);
  for (const i of spread) sheet.follow[i] = follows.leg(sheet.at[i]);
  return { leg: closed, hips };
}

/** The hips closed below, where the legs take over: rounder behind than ahead. */
function seat(trunk: Ring[], s: number): Ring[] {
  const [z, u, v, front, back, left, right, n] = trunk[1];
  const row = (down: number, f: number, r: number, side: number): Ring => [z - down * s, u, v, front * f, back * r, left * side, right * side, n];
  return [row(0.17, 0.2, 0.2, 0.2), row(0.145, 0.5, 0.52, 0.55), row(0.11, 0.76, 0.78, 0.8), row(0.07, 0.91, 0.93, 0.92), row(0.035, 0.98, 0.99, 0.98), ...trunk.slice(1)];
}

/** Rows down a leg, closer together at the knee, where it bends, and at the hem. */
function heights(b: Body, from: number, to: number): number[] {
  const knee = 0.277 * b.tall + SOLE, all: number[] = [];
  for (let z = from; z > to + 0.012; ) {
    all.push(z);
    const near = Math.min(Math.abs(z - knee) / (0.16 * b.tall), Math.max(z - to, 0) / (0.09 * b.tall), 1);
    z -= (0.015 + 0.0155 * near) * b.tall;
  }
  return [...all, to];
}
