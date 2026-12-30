/** The way a spray gun goes over the outside of the body: stroke beside stroke, forth and back, the front half of a side and then the rear half. */
import { type Vec3, norm, sub } from '../../../math/linear/vec';
import type { Place, Stroke } from '../product';
import { outOf, through } from './body/cast';
import { behind, flank } from './body/path';

/** How far one place is from the next at most (m); a gun goes straight between them. */
const STEP = 0.2;

function stroke(at: (t: number) => Vec3, from: number, to: number): Place[] {
  const many = Math.ceil(Math.abs(to - from) / STEP);
  return Array.from({ length: many + 1 }, (_, i) => { const p = at(from + ((to - from) * i) / many); return { p, n: outOf(p) }; });
}
const forth = (strokes: readonly Place[][]): Place[][] => strokes.map((s, i) => (i % 2 ? [...s].reverse() : s));
const along = (z: number, from: number, to: number) => stroke((x) => flank(x, z), from, to);
/** Seen from above; from low enough for the front end of the bonnet. */
const over = (y: number, from: number, to: number) => stroke((x) => through([x, y, 0.5], [0, 0, 1]), from, to);

/** On the left side: up the flank and over to the middle of roof and bonnet, or round to that of the tailgate. */
export const leftStrokes = (): Record<'front' | 'rear', readonly (readonly Place[])[]> => ({
  front: forth([
    along(0.12, 0.82, 0), along(0.32, 0.8, 0), along(0.52, 1.66, 0), along(0.68, 1.5, 0), along(0.85, 0.7, 0), along(1.02, 0.42, 0), over(0.5, 0.2, 0), over(0.3, 0.22, 0), over(0.1, 0.24, 0),
    over(0.62, 0.95, 1.7), over(0.44, 0.98, 1.82), over(0.26, 1, 1.88), over(0.09, 1.02, 1.9),
  ]),
  rear: forth([
    along(0.12, 0, -0.94), along(0.32, 0, -0.96), along(0.52, 0, -1.72), along(0.68, 0, -1.68), along(0.85, 0, -1.6), along(1.02, 0, -1.5), over(0.5, 0, -1.42), over(0.3, 0, -1.44), over(0.1, 0, -1.45),
    ...[1.12, 0.93, 0.76, 0.58].map((z) => stroke((y) => behind(y, z), 0.09, z > 1 ? 0.5 : 0.6)),
  ]),
});

const longOf = (way: readonly Place[]): number => way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, way[i].p)), 0);
const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
const mirrored = ({ p, n }: Place): Place => ({ p: flip(p), n: flip(n) });

let all: readonly Stroke[] | null = null;

/** On both sides, each half of one after the other. On the right one they go the other way round, or two guns would meet over the middle of the car. */
export const strokes = (): readonly Stroke[] => (all ??= (['left', 'right'] as const).flatMap((side) => (['front', 'rear'] as const).flatMap((half) => {
  const some = leftStrokes()[half].map((way): Stroke => ({ seam: `${half}-${side}`, way, long: longOf(way) }));
  return side === 'left' ? some : some.reverse().map((s) => ({ ...s, way: s.way.map(mirrored).reverse() }));
})));
