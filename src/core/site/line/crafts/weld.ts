/** The body is welded together spot by spot, before anything is hung on it that would keep guns out. */
import type { Vec3 } from '../../../math/linear/vec';
import { SPOT } from '../../../robot/effectors/spot';
import { type Good, becomes } from '../../goods';
import type { Product } from '../../products/product';
import { type Craft, capital, noneYet } from './craft';

/** From one spot to the next beside it, and from one seam to another (s). */
const ON = 0.49, OVER = 4.3;

export function weld(product: Product): Craft {
  const { spots, steps, parts, pieces, many } = product, later = steps.slice(steps.indexOf('welded') + 1).filter((word) => word in parts);
  const seam = (i: number): string => spots()[i].id.slice(0, spots()[i].id.lastIndexOf('-'));
  const isBegun = (car: Good, i: number): boolean => car.done.includes('welded') || !!car.begun?.spots?.includes(i);
  let at: readonly Vec3[] | null = null;
  return {
    does: 'weld', product, seam,
    get at() {
      return (at ??= spots().map(({ p }) => p));
    },
    wants: (car, i) => !isBegun(car, i) && spots()[i].joins.every((id) => car.done.includes(id)) && !later.some((id) => car.done.includes(id)),
    did(car, i) {
      const some = ((car.begun ??= {}).spots ??= []);
      if (!some.includes(i)) some.push(i);
      if (some.length < spots().length) return;
      delete car.begun;
      becomes(car, [...car.done, 'welded']);
    },
    lacks({ done }) {
      const missing = pieces.find((id) => !done.includes(id) && spots().some(({ joins }) => joins.includes(id))), first = later.find((id) => done.includes(id));
      if (done.includes('welded') || (!missing && !first)) return `${capital(many)} are welded already`;
      return missing ? noneYet(product, missing) : `${capital(many)} have their ${parts[first!].called ?? parts[first!].label.toLowerCase()} on already`;
    },
    time: (i) => SPOT.shuts + SPOT.flows + SPOT.opens + (i && seam(i) === seam(i - 1) ? ON : OVER),
  };
}
