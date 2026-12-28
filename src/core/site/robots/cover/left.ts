/** What is left to do of a part for one who goes over it: stretches of rows, none twice, and none that somebody else gets to who is nearer. */
import type { Finish } from '../../surface/finishes';
import { type Rows, type Stretch, lacking } from '../../surface/rows';

/** Where on the part it can work. */
export interface Goes {
  readonly rows: Rows;
  readonly finish: Finish;
  /** How far a place is from where it stands (m); Infinity where it doesn't get to it. */
  far(at: number): number;
  /** Whether it goes straight on from one place of a row to the next. */
  follows(a: number, b: number): boolean;
}

/** Somebody else who does the same: how far any place on the part is from there. */
export interface Other {
  far(u: number, v: number): number;
}

/** `got` is what the part has, and `went` where this one has been on it already. The highest come first. */
export function left(goes: Goes, got: readonly number[] | undefined, went: Uint8Array, others: readonly Other[]): Stretch[] {
  const { rows, rows: { us, vs, lead }, finish: { wants } } = goes, n = us.length, lacks = lacking(rows, got, wants), all: Stretch[] = [];
  const isOurs = (at: number, u: number, v: number): boolean => others.every((o) => o.far(u, v) >= goes.far(at));
  for (let row = vs.length - 1; row >= 0; row--) for (let from = 0, to = 0; from < n; from = to + 1) {
    const at = row * n;
    to = from;
    if (goes.far(at + from) === Infinity) continue;
    while (to + 1 < n && goes.follows(at + to, at + to + 1)) to++;
    const need = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((i) => lacks[at + i] && !went[at + i] && isOurs(at + i, us[i], vs[row]));
    if (need.length) all.push({ row, from: Math.max(from, need[0] - lead), to: Math.min(to, need.at(-1)! + lead) });
  }
  return all;
}
