/** The rows in which a tool goes over a part, and places along them. Every dot of the part belongs to the place that is nearest to it. */
import type { Finish } from './finishes';
import { type Patch, countOf } from './patch';

export interface Rows {
  /** Where places are along the part and rows across it: 0 to 1, or a little past its edges. */
  us: readonly number[];
  vs: readonly number[];
  /** For each dot its place: `i + k * us.length` for the one at `us[i]` in the row at `vs[k]`. */
  of: Int32Array;
  /** So many places before the first dot it has to be up to speed. */
  lead: number;
}

/** Part of a row, from one place to another, either way. */
export interface Stretch {
  row: number;
  from: number;
  to: number;
}

/** From one place to the next (m). */
export const STEP = 0.02;

/** So many from one to the other, both among them; only the middle where they are the wrong way round. */
function spread(from: number, to: number, by: number): number[] {
  if (to <= from) return [(from + to) / 2];
  const n = Math.max(1, Math.ceil((to - from) / by - 1e-9));
  return Array.from({ length: n + 1 }, (_, i) => from + (i / n) * (to - from));
}

const nearest = (all: readonly number[], v: number): number => (all.length < 2 ? 0 : Math.min(Math.max(Math.round(((v - all[0]) / (all.at(-1)! - all[0])) * (all.length - 1)), 0), all.length - 1));

/** The place that is nearest to this one on the part. */
export const placeAt = ({ us, vs }: Pick<Rows, 'us' | 'vs'>, u: number, v: number): number => nearest(us, u) + nearest(vs, v) * us.length;

/** Those next to it, in its row and in the ones beside that. */
export function beside({ us: { length: n }, vs }: Pick<Rows, 'us' | 'vs'>, at: number): number[] {
  const i = at % n, k = Math.floor(at / n);
  return [i > 0 ? at - 1 : -1, i < n - 1 ? at + 1 : -1, k > 0 ? at - n : -1, k < vs.length - 1 ? at + n : -1].filter((j) => j >= 0);
}

export function rowsOf(patch: Patch, { apart, inside, ends }: Pick<Finish, 'apart' | 'inside' | 'ends'>, step = STEP): Rows {
  const { long, wide, along, across } = patch, us = spread(ends / long, 1 - ends / long, step / long), vs = spread(inside / wide, 1 - inside / wide, apart / wide), of = new Int32Array(countOf(patch));
  for (let j = 0; j < across; j++) for (let i = 0; i < along; i++) of[i + j * along] = placeAt({ us, vs }, (i + 0.5) / along, (j + 0.5) / across);
  return { us, vs, of, lead: Math.max(1, Math.ceil(-ends / step)) };
}

/** Which places have a dot that hasn't got enough yet, which may be another amount for each dot. */
export function lacking({ us, vs, of }: Rows, got: readonly number[] | undefined, enough: number | readonly number[]): Uint8Array {
  const all = new Uint8Array(us.length * vs.length), each = typeof enough !== 'number';
  for (let i = 0; i < of.length; i++) if (!got || got[i] < (each ? enough[i] : enough)) all[of[i]] = 1;
  return all;
}
