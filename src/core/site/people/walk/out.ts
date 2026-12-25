/** Out from under something that has been put on top of somebody, or away from what they stand too close to. */
import { into } from '../../frames';
import { PERSON } from '../person';
import { type Floor, LEAST, STANDS, floorOf, outOf, roomAt, withMore } from '../ways/floor';
import { SHUFFLES } from './move';
import { near } from './others/crowd';
import { WALL, someoneMeets } from './others/meets';
import { AIR, blocksOf } from './shape';
import { type Walker, clean, does, halt, spotOf } from './walker';

/** Something beside them stops them for so long before they step back from it (s). */
const STOPS = 0.3;

/** Whether they stand in a thing, or don't get on along one; and if so, a step on out from it, the shortest way, or `shut` when there is none. */
export function getsOut(now: Walker): 'no' | 'gets' | 'shut' {
  const { m, at, dt } = now, floor = floorOf(now.around.layout), { x, y } = spotOf(now), room = roomAt(floor, x, y), isIn = room <= STANDS - 1e-6;
  if (!isIn && !(m.met === WALL && m.stuck > STOPS && room < LEAST - 0.005)) return 'no';
  const step = (on: Floor) => {
    const free = outOf(on, x, y, LEAST);
    if (!free) return null;
    const [u, v] = free, by = Math.min(1, (SHUFFLES * dt) / Math.hypot(u - x, v - y));
    return { x: x + (u - x) * by, y: y + (v - y) * by, yaw: 0 };
  };
  let to = step(floor);
  if (to && someoneMeets(now, to.x, to.y, PERSON.r)) to = step(withMore(floor, blocksOf(near(now), null, AIR))) ?? to;
  const isShut = !to || someoneMeets(now, to.x, to.y, PERSON.r) !== '';
  // Who is only too near to it does something else meanwhile.
  if (isShut && !isIn) return 'no';
  halt(m);
  // They go on with it until there is room enough.
  [m.met, m.stuck] = [WALL, STOPS + dt];
  does(m, 'stands', dt);
  if (!to || isShut) return to ? 'gets' : 'shut';
  const p = into(at, to);
  [m.at.x, m.at.y] = [clean(p.x), clean(p.y)];
  return 'gets';
}
