/** The body is welded together spot by spot, before anything is hung on it that would keep guns out. */
import type { Vec3 } from '../../../math/linear/vec';
import { SPOT } from '../../../robot/effectors/spot';
import { type Good, becomes } from '../../goods';
import type { Product } from '../../products/product';
import { capital } from '../../products/words';
import { type Craft, noneYet } from './craft';

/** From one spot to the next beside it, and from one seam to another (s). */
const ON = 0.49, OVER = 4.3;

export function weld(product: Product): Craft {
  const { spots, steps, parts, pieces, many } = product, later = steps.slice(steps.indexOf('welded') + 1).filter((word) => word in parts);
  const seam = (i: number): string => spots()[i].id.slice(0, spots()[i].id.lastIndexOf('-'));
  const isBegun = (unit: Good, i: number): boolean => unit.done.includes('welded') || !!unit.begun?.spots?.includes(i);
  let at: readonly Vec3[] | null = null;
  return {
    does: 'weld', product, seam,
    get at() {
      return (at ??= spots().map(({ p }) => p));
    },
    get none() {
      return spots().length ? undefined : `${capital(many)} have nothing to weld`;
    },
    wants: (unit, i) => !isBegun(unit, i) && spots()[i].joins.every((id) => unit.done.includes(id)) && !later.some((id) => unit.done.includes(id)),
    did(unit, i) {
      const some = ((unit.begun ??= {}).spots ??= []);
      if (!some.includes(i)) some.push(i);
      if (some.length < spots().length) return;
      delete unit.begun;
      becomes(unit, [...unit.done, 'welded']);
    },
    lacks({ done }) {
      const missing = pieces.find((id) => !done.includes(id) && spots().some(({ joins }) => joins.includes(id))), first = later.find((id) => done.includes(id));
      if (done.includes('welded') || (!missing && !first)) return `${capital(many)} are welded already`;
      return missing ? noneYet(product, missing) : `${capital(many)} have their ${parts[first!].called ?? parts[first!].label.toLowerCase()} on already`;
    },
    time: (i) => SPOT.shuts + SPOT.flows + SPOT.opens + (i && seam(i) === seam(i - 1) ? ON : OVER),
  };
}
