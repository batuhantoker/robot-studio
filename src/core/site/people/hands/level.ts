/** How high somebody carries something: as high as the elbows, and higher over what is in the way or may ride up to it. */
import { loadMeets } from '../walk/others/meets';
import { type Walker, spotOf, toward } from '../walk/walker';
import { leans } from './lean';
import { heldAs } from './load';
import { swingsAt } from './room';

/** So fast it is lifted or let down on the way (m/s); up to so far from where they took it they hold it as high as there, and from so near on as where they set it down (m). */
const LIFTS = 0.4, AWAY = 0.4, COMES = 1;

export function levels(now: Walker): void {
  const { m, dt } = now, { load, deed, walk } = m;
  if (!load || deed && deed.step !== 'goes') return;
  leans(now);
  const here = spotOf(now), isBy = deed?.does === 'put' && walk && Math.hypot(walk.goal.x - here.x, walk.goal.y - here.y) < COMES, least = isBy ? deed.high : 0, z = heldAs(load.size, load.yaw).z + least;
  m.high = Math.max(m.high, least);
  if (Math.abs(load.z - z) < 1e-9 && m.high === least) return;
  m.raised = Math.max(0, m.raised - dt);
  if (m.high > least && !m.raised && !loadMeets(now, { ...load, z }, here, here, load) && ((walk?.s ?? 0) > AWAY || swingsAt(now, load, z))) m.high = least;
  const next = toward(load.z, z + m.high - least, LIFTS * dt);
  if (!loadMeets(now, { ...load, z: next }, here, here, load)) load.z = next;
}
