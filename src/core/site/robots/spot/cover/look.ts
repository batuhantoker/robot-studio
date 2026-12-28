/** Where an arm could stand to go all over a part: looked at from places far apart first, and then nearer and nearer round the best of them. */
import { chainFrames } from '../../../../chain/kinematics/frames';
import { rodrigues } from '../../../../math/linear/mat3';
import { applyTransform } from '../../../../math/linear/transform';
import { type Vec3, add, dot, norm, scale, sub } from '../../../../math/linear/vec';
import type { Finish } from '../../../surface/finishes';
import type { Patch } from '../../../surface/patch';
import type { Spot } from '../../../types';
import { lengthOf } from '../../arm/ready';
import type { Floor } from '../floor';
import { GRID, HIGH, type Place, type Seeker } from '../look';
import { Reach } from '../reach';

/** Places so many steps of the grid apart are looked at, one after the other, round so many of the best. */
const STEPS = [4, 2, 1], BEST = 4;
/** These places on a part show which way it is and how far it goes. */
const ENDS = [0, 0.5, 1];

/** What is gone over, where it is held, and how far from it the tool is (m). */
interface Held {
  patch: Patch;
  at: Spot;
  finish: Pick<Finish, 'off'>;
}

interface Seen extends Place {
  /** In steps of the grid: where its first joint is. */
  is: readonly [x: number, y: number, stand: number];
  worth: number;
}

/** The best first. `worth` says how good it is where it has just been put, 0 where it gets to nothing. Where there are none, `shut` is whether it would get to something at a place that isn't free. */
export function placesOver({ arm, foot, up, bolted }: Seeker, { patch, at: held, finish }: Held, floor: Floor, goes: (to: Place) => void, worth: () => number): { places: Place[]; shut: boolean } {
  const its = lengthOf(arm, arm.ready), long = its + finish.off, reach = new Reach(arm, its), { origins } = chainFrames(arm.chain, arm.ready), high = up + origins[Math.min(1, origins.length - 1)][2];
  const to = { R: rodrigues([0, 0, 1], held.yaw), p: [held.x, held.y, 0] as Vec3 }, all = ENDS.flatMap((v) => ENDS.map((u) => patch.at(u, v))), points = all.map(({ p }) => applyTransform(to, p));
  const middle = scale(points.reduce(add), 1 / points.length), faces = applyTransform({ ...to, p: [0, 0, 0] }, all.map(({ n }) => n).reduce(add));
  const seen = new Map<string, Seen | null>(), taken: Place[] = [];

  const looks = (...is: Seen['is']) => {
    const key = is.join(), [x, y, stand] = is.map((v) => v / GRID), off = sub([x, y, high + stand], middle);
    if (seen.has(key) || stand < 0 || stand > HIGH || (stand && !bolted)) return;
    seen.set(key, null);
    // Neither from behind it nor from too far away.
    if (norm(off) > long || dot(off, faces) <= 0) return;
    const feet = reach.feet(x, y, points.map((p) => Math.atan2(p[1] - y, p[0] - x))), at = feet.find((s) => floor.isFree(s, foot, stand));
    if (!at) return void taken.push(...feet.slice(0, 1).map((s) => ({ at: s, stand })));
    goes({ at, stand });
    seen.set(key, { is, at, stand, worth: worth() });
  };
  const best = () => [...seen.values()].filter((s) => s !== null && s.worth > 0).sort((a, b) => b!.worth - a!.worth || a!.stand - b!.stand) as Seen[];

  for (const by of STEPS) {
    const round = [-by, 0, by], span = (v: number) => { const from = Math.ceil(((v - long) * GRID) / by); return Array.from({ length: Math.floor(((v + long) * GRID) / by) - from + 1 }, (_, i) => (from + i) * by); };
    if (by === STEPS[0]) for (const x of span(middle[0])) for (const y of span(middle[1])) for (let stand = 0; stand <= HIGH * GRID; stand += by) looks(x, y, stand);
    else for (const { is: [x, y, stand] } of best().slice(0, BEST)) for (const dx of round) for (const dy of round) for (const dz of round) looks(x + dx, y + dy, stand + dz);
  }
  const places = best(), gets = (to: Place) => (goes(to), worth() > 0);
  return { places, shut: !places.length && taken.some(gets) };
}
