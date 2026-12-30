/** What is ready for it gets its colour, stroke by stroke all over the outside. */
import type { Vec3 } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import { productIn } from '../../products/all';
import type { ColourId } from '../../products/colours';
import type { Product } from '../../products/product';
import { colourOf, paintedIn } from '../../products/steps';
import { capital } from '../../products/words';
import { finishOf } from '../../surface/finishes';
import { type Craft, noneYet } from './craft';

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

/** What is done to all of it just before that, where it hasn't been yet: 'primed', for most. */
function missing({ steps, parts }: Product, done: readonly string[]): string | undefined {
  const before = steps.slice(0, steps.indexOf('painted')).filter((step) => !(step in parts)).at(-1);
  return before && !done.includes(before) ? before : undefined;
}

/** Whether it is to be painted at all, and can be now. */
export function isToPaint({ what, done }: Pick<Good, 'what' | 'done'>): boolean {
  const product = productIn(what);
  return product.steps.includes('painted') && !colourOf(done) && !missing(product, done);
}

export function paint(product: Product): Craft {
  const { strokes, steps, many } = product;
  const has = ({ done, begun }: Good, i: number): boolean => !!colourOf(done) || begun?.strokes?.[i] === 1;
  let at: readonly Vec3[] | null = null;
  return {
    does: 'paint', product, has,
    get at() {
      return (at ??= strokes().map(({ way }) => way[way.length >> 1].p));
    },
    seam: (i) => strokes()[i].seam,
    none: steps.includes('painted') ? undefined : `${capital(many)} get no paint`,
    wants: (unit, i) => isToPaint(unit) && !has(unit, i),
    did: (unit, i) => sprayed(unit, i, 1),
    lacks({ done }) {
      const word = missing(product, done);
      return word && !colourOf(done) ? noneYet(product, word) : `${capital(many)} are painted already`;
    },
    time: (i, speed) => strokes()[i].long / (speed * PACE) + OVER,
  };
}
