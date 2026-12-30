/** Parts are put on a body one by one, each once what it is fixed to is there. */
import { type Vec3, norm, sub } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import type { Product } from '../../products/product';
import { colourOf, hasHad } from '../../products/steps';
import { capital } from '../../products/words';
import { type Craft, noneYet } from './craft';

/** To take one; for one that is glued on to lead it past a nozzle, and that slowly (m/s); then to bring it over and hold it until it is fixed, or all nuts of a wheel are tight (s). */
const TAKES = 14, GLUES = 9, SLOWLY = 0.25, PUTS = 8, BOLTS = 4.5;

export interface Fitting extends Craft {
  /** So much of the time for one it needs no unit (s). */
  ahead(i: number): number;
}

export function fit(product: Product): Fitting {
  const { pieces, parts, many } = product, own = pieces.map((id) => parts[id]), glues = new Map<number, number>();
  /** Bare sheet doesn't go on any more once the body has its coats. */
  const isLate = ({ done }: Good, i: number): boolean => !!own[i].steel && (done.includes('primed') || !!colourOf(done));
  const has = ({ done }: Good, i: number): boolean => done.includes(pieces[i]);
  const ahead = (i: number): number => {
    if (own[i].by !== 'glue') return TAKES;
    const bead = product.bead(pieces[i]), long = bead.reduce((sum, { p }, k) => sum + norm(sub(p, bead.at(k - 1)!.p)), 0);
    if (!glues.has(i)) glues.set(i, Math.round(GLUES + long / SLOWLY));
    return TAKES + glues.get(i)!;
  };
  return {
    does: 'fit', product, has,
    at: own.map((part): Vec3 => part.hold.p),
    seam: (i) => pieces[i],
    wants: (unit, i) => !has(unit, i) && own[i].after.every((step) => hasHad(unit.done, step)) && !isLate(unit, i),
    did(unit, i) {
      if (!has(unit, i)) becomes(unit, [...unit.done, pieces[i]]);
    },
    lacks(unit, some) {
      const { done } = unit, left = some.filter((i) => !has(unit, i)), first = left.flatMap((i) => own[i].after).find((step) => !hasHad(done, step));
      const called = new Set(some.map((i) => own[i].called ?? own[i].label.toLowerCase()));
      if (!left.length) return `${capital(many)} have ${called.size > 1 ? 'these pieces' : `their ${[...called][0]}`} already`;
      if (first && !left.every((i) => isLate(unit, i))) return noneYet(product, first);
      return `${capital(many)} are ${colourOf(done) ? 'painted' : 'primed'} already`;
    },
    ahead,
    time: (i) => ahead(i) + PUTS + (own[i].by === 'bolts' ? BOLTS : 0),
  };
}
