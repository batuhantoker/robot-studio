/** The inside of a way through a wall: its two sides, and what is over and under it. */
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { THICK } from '../../../../../core/site/building/parts/shell';
import type { Faces, Hole } from '../faces';

/** How far the sheet stands back behind the lower part (m). */
export const BACK = 0.1;

/** A point of a wall: so far behind its face, along it as seen from the room, and up it. */
export type At = (x: number) => (u: number, v: number) => Vec3;

/** Across the wall from `x` behind its face to its back, seen from the left with `right`. */
export function upright(to: Faces, at: At, u: number, x: number, lo: number, hi: number, right: boolean): void {
  const c = [at(x)(u, lo), at(THICK)(u, lo), at(THICK)(u, hi), at(x)(u, hi)];
  if (hi > lo) to.piece(right ? c : c.reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/** From `foot` up to `lower` it is of the lower part, and of the sheet from there on. */
export function lined(stone: Faces, sheet: Faces, at: At, { from, to, low, high }: Hole, [foot, lower]: readonly [number, number]): void {
  const level = (z: number, a: number, b: number) => {
    const x = z > lower ? BACK : 0;
    (x ? sheet : stone).piece([at(THICK)(a, z), at(THICK)(b, z), at(x)(b, z), at(x)(a, z)], [[a, 0], [b, 0], [b, 0.1], [a, 0.1]]);
  };
  for (const [u, right] of [[from, true], [to, false]] as const) {
    upright(stone, at, u, 0, Math.max(low, foot), Math.min(lower, high), right);
    upright(sheet, at, u, BACK, Math.max(low, lower), high, right);
  }
  level(high, from, to);
  if (low > 0) level(low, to, from);
}

/** The face of a wall: the lower part, the step on top of it, and the sheet up to `top`. */
export function faced(stone: Faces, sheet: Faces, at: At, us: readonly number[], [foot, lower, height]: readonly [number, number, number], gaps: readonly Hole[], windows: readonly Hole[], top: (u: number) => number): void {
  stone.face(at(0), us, [foot, lower], gaps);
  stone.face((u, v) => at(v)(u, lower), us, [0, BACK], gaps.filter((g) => g.low < lower && g.high > lower).map((g) => ({ ...g, low: -1, high: 1 })));
  sheet.face(at(BACK), us, [lower, height], [...gaps, ...windows], top);
}
