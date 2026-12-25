/** What goes round the neck: a knitted band, a collar that stands, or one that is turned down. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Body, sizeOf } from '../body/measures';
import { type Field, away, onto, reach, through } from '../mesh/field';
import type { Sheet } from '../mesh/sheet';
import type { Sewn } from './top';

export type Collar = 'band' | 'stand' | 'turned';

const step = (p: Vec3, d: Vec3, k: number): Vec3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));
/** How far down it is turned, by its place from the throat, 0, to the middle of the back, 1: two tips ahead (m). */
const FALL = through([0, 0.0625, 0.125, 0.1875, 0.25, 0.3125, 0.5, 1], [0.002, 0.016, 0.033, 0.052, 0.034, 0.02, 0.015, 0.018]);

/** Sewn on to the last row of the shirt; `skin` is the surface of the neck and the shoulders under it. */
export function collar<P extends string>(sheet: Sheet<P>, b: Body, { grid, field }: Sewn, skin: Field, kind: Collar, paint: P): void {
  const s = sizeOf(b), edge = grid[grid.length - 1], before = grid[grid.length - 2], n = edge.length - 1;
  const on = edge.map((i, c): Vec3 => {
    const [x, y, z] = sheet.at[i], [a, d, e] = sheet.at[before[c]], long = Math.hypot(x - a, y - d, z - e);
    return [(x - a) / long, (y - d) / long, (z - e) / long];
  });
  const flat = (c: number, p: Vec3): Vec3 => (c % n ? p : [p[0], 0, p[2]]);
  /** At the neck, so far over the edge and off the skin. */
  const stand = (c: number, up: number, off: number): Vec3 => {
    const a = (Math.PI * c) / n, z = sheet.at[edge[c]][2] + up * s, o: Vec3 = [(sheet.at[edge[0]][0] + sheet.at[edge[n]][0]) / 2 - 0.008 * s, 0, z], d: Vec3 = [Math.cos(a), Math.sin(a), 0];
    return flat(c, step(o, d, reach(skin, o, d, 0.06 * s) + off * s));
  };
  /** On the shirt, so far past the edge, below 0 back from it, and off the cloth. */
  const lie = (c: number, past: number, off: number): Vec3 => {
    const p = onto(field, step(sheet.at[edge[c]], on[c], past * s));
    return flat(c, step(p, away(field, p), off * s));
  };
  const add = (of: (c: number) => Vec3, shade = 1) => edge.map((i, c) => sheet.point(of(c), sheet.follow[i], shade));
  const inside = () => add((c) => stand(c, -0.01, -0.01), 0.4);

  if (kind === 'band') {
    const top = add((c) => lie(c, 0.017, 0.0008)), rim = add((c) => between(sheet.at[top[c]], stand(c, 0.012, 0), 0.35));
    sheet.weave([edge, add((c) => lie(c, 0.002, 0.0022)), add((c) => lie(c, 0.0145, 0.0024)), top, rim, inside()], () => paint);
    return;
  }
  // Lower at the throat than behind.
  const high = (c: number) => 1 - 0.55 * bump(c / n, 0, 0.16);
  if (kind === 'stand') {
    sheet.weave([edge, add((c) => between(sheet.at[edge[c]], stand(c, 0.03, 0.012), 0.5)), add((c) => stand(c, 0.034 * high(c) + 0.004, 0.0105)), add((c) => stand(c, 0.037 * high(c) + 0.004, 0.0085)), add((c) => stand(c, 0.033 * high(c) + 0.004, 0.0062)), inside()], () => paint);
    return;
  }
  const top = (c: number) => 0.027 * high(c) + 0.002, fall = (c: number) => FALL(c / n);
  const crest = add((c) => stand(c, top(c), 0.0075)), over = add((c) => stand(c, top(c) + 0.0005, 0.011)), low = (c: number) => lie(c, -fall(c), 0.0055);
  sheet.weave([crest, add((c) => stand(c, top(c) - 0.004, 0.0055)), inside()].reverse().map((r) => [...r].reverse()), () => paint);
  // The part turned down is seen from outside, its rows go up to the crest.
  const middle = add((c) => {
    const p = between(sheet.at[over[c]], low(c), 0.5);
    return flat(c, step(p, away(field, p), 0.003 * s));
  });
  sheet.weave([add((c) => lie(c, -fall(c) + 0.002, 0.0015)), add(low), middle, over, crest], () => paint);
}
