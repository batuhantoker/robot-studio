/** A primed body gets its colour, stroke by stroke all over the outside. */
import type { Vec3 } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import { productIn } from '../../products/all';
import type { ColourId } from '../../products/colours';
import type { Product } from '../../products/product';
import { colourOf, paintedIn } from '../../products/steps';
import { capital } from '../../products/words';
import { finishOf } from '../../surface/finishes';
import type { Craft } from './craft';

/** For one that nobody has given a colour. */
const PLAIN: ColourId = 'blue';
const PACE = finishOf({ does: 'paint', wide: 0.1 }).pace;
/** To get going and to stop again at either end of a stroke, with the way over to the next (s). */
const OVER = 1.2;

/** One stroke has come so far on a unit, as a share of its length. */
export function sprayed(unit: Good, i: number, share: number): void {
  const begun = (unit.begun ??= {}), so = (begun.strokes ??= productIn(unit.what).strokes().map(() => 0));
  so[i] = Math.max(so[i], share);
  if (so.some((s) => s < 1)) return;
  const { colour = PLAIN } = begun;
  delete unit.begun;
  becomes(unit, [...unit.done, paintedIn(colour)]);
}

export const isToPaint = ({ done }: Pick<Good, 'done'>): boolean => done.includes('primed') && !colourOf(done);

export function paint(product: Product): Craft {
  const { strokes, many } = product;
  let at: readonly Vec3[] | null = null;
  return {
    does: 'paint', product,
    get at() {
      return (at ??= strokes().map(({ way }) => way[way.length >> 1].p));
    },
    seam: (i) => strokes()[i].seam,
    wants: (unit, i) => isToPaint(unit) && (unit.begun?.strokes?.[i] ?? 0) < 1,
    did: (unit, i) => sprayed(unit, i, 1),
    lacks: ({ done }) => `${capital(many)} ${colourOf(done) ? 'are painted already' : 'aren’t primed yet'}`,
    time: (i, speed) => strokes()[i].long / (speed * PACE) + OVER,
  };
}
