/** Parts are put on a body one by one, each once what it is fixed to is there. */
import { type Vec3, norm, sub } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import type { Product } from '../../products/product';
import { colourOf } from '../../products/steps';
import { type Craft, capital, noneYet } from './craft';

/** To take one; for one that is glued on to lead it past a nozzle, and that slowly (m/s); then to bring it over and hold it until it is fixed, or all nuts of a wheel are tight (s). */
const TAKES = 14, GLUES = 9, SLOWLY = 0.25, PUTS = 8, BOLTS = 4.5;

export interface Fitting extends Craft {
  /** So much of the time for one it needs no car (s). */
  ahead(i: number): number;
}

export function fit(product: Product): Fitting {
  const { pieces, parts, many } = product, own = pieces.map((id) => parts[id]), glues = new Map<number, number>();
  /** Bare sheet doesn't go on any more once the body has its coats. */
  const isLate = ({ done }: Good, i: number): boolean => !!own[i].steel && (done.includes('primed') || !!colourOf(done));
  const ahead = (i: number): number => {
    if (own[i].by !== 'glue') return TAKES;
    const bead = product.bead(pieces[i]), long = bead.reduce((sum, { p }, k) => sum + norm(sub(p, bead.at(k - 1)!.p)), 0);
    if (!glues.has(i)) glues.set(i, Math.round(GLUES + long / SLOWLY));
    return TAKES + glues.get(i)!;
  };
  return {
    does: 'fit', product,
    at: own.map((part): Vec3 => part.hold.p),
    seam: (i) => pieces[i],
    wants: (car, i) => !car.done.includes(pieces[i]) && own[i].after.every((word) => car.done.includes(word)) && !isLate(car, i),
    did(car, i) {
      if (!car.done.includes(pieces[i])) becomes(car, [...car.done, pieces[i]]);
    },
    lacks(car, some) {
      const { done } = car, left = some.filter((i) => !done.includes(pieces[i])), first = left.flatMap((i) => own[i].after).find((word) => !done.includes(word));
      if (!left.length) return `${capital(many)} have their ${some.every((i) => own[i].by === 'bolts') ? 'wheels' : 'panels'} already`;
      if (first && !left.every((i) => isLate(car, i))) return noneYet(product, first);
      return `${capital(many)} are ${colourOf(done) ? 'painted' : 'primed'} already`;
    },
    ahead,
    time: (i) => ahead(i) + PUTS + (own[i].by === 'bolts' ? BOLTS : 0),
  };
}
