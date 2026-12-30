/** A primed body gets its colour, stroke by stroke all over the outside. */
import { type Vec3, norm, sub } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import type { Place } from '../../products/car/panels';
import { colourOf, paintedIn } from '../../products/car/steps';
import { leftStrokes } from '../../products/car/strokes';
import type { ColourId } from '../../products/colours';
import { finishOf } from '../../surface/finishes';
import type { Craft } from './craft';

export interface Stroke {
  /** Those of one half of a side are done one after the other. */
  seam: string;
  way: readonly Place[];
  /** How long it is (m). */
  long: number;
}

/** For a car that nobody has given a colour. */
const PLAIN: ColourId = 'blue';
const PACE = finishOf({ does: 'paint', wide: 0.1 }).pace;
/** To get going and to stop again at either end of a stroke, with the way over to the next (s). */
const OVER = 1.2;

const longOf = (way: readonly Place[]): number => way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, way[i].p)), 0);
const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
const mirrored = ({ p, n }: Place): Place => ({ p: flip(p), n: flip(n) });

let all: readonly Stroke[] | null = null;
let at: readonly Vec3[] | null = null;

/** On both sides, each half of one after the other. On the right one they go the other way round, or two guns would meet over the middle of the car. */
export const strokes = (): readonly Stroke[] => (all ??= (['left', 'right'] as const).flatMap((side) => (['front', 'rear'] as const).flatMap((half) => {
  const some = leftStrokes()[half].map((way): Stroke => ({ seam: `${half}-${side}`, way, long: longOf(way) }));
  return side === 'left' ? some : some.reverse().map((s) => ({ ...s, way: s.way.map(mirrored).reverse() }));
})));

/** One stroke has come so far on a car, as a share of its length. */
export function sprayed(car: Good, i: number, share: number): void {
  const begun = (car.begun ??= {}), so = (begun.strokes ??= strokes().map(() => 0));
  so[i] = Math.max(so[i], share);
  if (so.some((s) => s < 1)) return;
  const { colour = PLAIN } = begun;
  delete car.begun;
  becomes(car, [...car.done, paintedIn(colour)]);
}

export const isToPaint = ({ done }: Pick<Good, 'done'>): boolean => done.includes('primed') && !colourOf(done);

export const PAINT: Craft = {
  does: 'paint',
  get at() {
    return (at ??= strokes().map(({ way }) => way[way.length >> 1].p));
  },
  seam: (i) => strokes()[i].seam,
  wants: (car, i) => isToPaint(car) && (car.begun?.strokes?.[i] ?? 0) < 1,
  did: (car, i) => sprayed(car, i, 1),
  lacks: ({ done }) => (colourOf(done) ? 'Cars are painted already' : 'Cars aren’t primed yet'),
  time: (i, speed) => strokes()[i].long / (speed * PACE) + OVER,
};
