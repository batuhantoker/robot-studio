/** The body is welded together spot by spot, before anything is hung on it that would keep guns out. */
import type { Vec3 } from '../../../math/linear/vec';
import { SPOT } from '../../../robot/effectors/spot';
import { type Good, becomes } from '../../goods';
import { weldSpots } from '../../products/car/joints/spots';
import type { Craft } from './craft';

/** They close the holes that a gun reaches in through. */
const SHUT = /^(door|bonnet|tailgate|wind)/;
/** From one spot to the next beside it, and from one seam to another (s). */
const ON = 0.49, OVER = 4.3;

const isBegun = (car: Good, i: number): boolean => car.done.includes('welded') || !!car.begun?.spots?.includes(i);

const seam = (i: number): string => weldSpots()[i].id.slice(0, weldSpots()[i].id.lastIndexOf('-'));

let at: readonly Vec3[] | null = null;

export const WELD: Craft = {
  does: 'weld',
  get at() {
    return (at ??= weldSpots().map(({ p }) => p));
  },
  seam,
  wants: (car, i) => !isBegun(car, i) && weldSpots()[i].joins.every((id) => car.done.includes(id)) && !car.done.some((w) => SHUT.test(w)),
  did(car, i) {
    const spots = ((car.begun ??= {}).spots ??= []);
    if (!spots.includes(i)) spots.push(i);
    if (spots.length < weldSpots().length) return;
    delete car.begun;
    becomes(car, [...car.done, 'welded']);
  },
  lacks: ({ done }) => (done.includes('welded') ? 'Cars are welded already' : done.includes('roof') ? 'Cars have their doors on already' : 'Cars have no roof yet'),
  time: (i) => SPOT.shuts + SPOT.flows + SPOT.opens + (i && seam(i) === seam(i - 1) ? ON : OVER),
};
