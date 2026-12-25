/** Tending a machine: taking out what is done, putting in what comes, and starting it. */
import type { Good } from '../../goods';
import { into, out } from '../../frames';
import type { Around, Say } from '../../run/behaviour';
import type { Spot } from '../../types';
import { type Work, restsFrom, worksAt } from '../hands/busy';
import type { Walker } from '../walk/walker';
import { type Operator, takesFrom } from './errands';
import { beside, hasRoom, isTaken, standsOf } from './stands';
import { refusal, suited } from './suits';
import { waits } from './wait';
import { nameOf, say, troubles } from './words';

/** They press a button for this long, look at the panel for that long, and that often (s). */
const PRESSES = 0.8, CHECKS = 4, EVERY = 25;
/** Their palms are so far from what their fingertips touch (m). */
const FINGERS = 0.1;

const flat = ({ x, y }: Pick<Spot, 'x' | 'y'>): [number, number] => [x, y];

/** The panel of a machine, or its screen, and where they stand for it; without one they reach out in front of them. */
function panelOf(now: Walker, item: string): Work | null {
  const placed = now.around.layout.items.get(item)!, [stand] = standsOf(placed), panel = placed.solids.find((s) => s.part === 'panel' || s.part === 'screen');
  if (!stand) return null;
  if (!panel) return { stand, at: [...flat(out(stand, { x: 0.3, y: 0, yaw: 0 })), 1.15], apart: 0.2 };
  const spot = beside(now, stand, panel.at), p = into(panel.at, spot), [l, w, h] = panel.size;
  // To the middle of its face, which is on one of the broad sides.
  const [x, y] = l < w ? [(Math.sign(p.x) * l) / 2, 0] : [0, (Math.sign(p.y) * w) / 2], by = FINGERS / Math.hypot(p.x - x, p.y - y);
  return { stand: spot, at: [...flat(out(panel.at, { x: x + (p.x - x) * by, y: y + (p.y - y) * by, yaw: 0 })), panel.at.z + 0.4 * h], apart: 0.2 };
}

/** What a machine is done with: what has been worked on, once it waits to get rid of it. */
export function finished({ around }: { readonly around: Pick<Around, 'says' | 'offers'> }, item: string): Good[] {
  return around.says(item)?.state === 'blocked' ? around.offers(item).filter((g) => g.done.length > 0) : [];
}

/** What of the goods somewhere fits into the machine as it is now. One of each sort is asked for. */
function wanted(now: Walker, from: string, item: string): Good[] {
  const fits = new Map<string, boolean>();
  return now.around.offers(from).filter((g) => {
    const sort = `${g.what} ${g.done.join()}`;
    if (!fits.has(sort)) fits.set(sort, now.around.places(g, item).length > 0);
    return fits.get(sort);
  });
}

/** A look at the panel now and then, or the button that starts it. */
function seesTo(now: Operator, name: string): Say | null {
  const { m, dt, around, it: { set } } = now, panel = panelOf(now, set.at);
  if (around.says(set.at)?.state === 'works') m.starts = false;
  m.next -= dt;
  if (!panel || !(m.starts || m.next <= 0)) return null;
  const why = !hasRoom(now, panel.stand) ? 'tight' : isTaken(now, panel.stand, 'robot') ? 'robot' : '';
  if (why) {
    restsFrom(now);
    return m.starts ? troubles(why, name) : null;
  }
  const got = worksAt(now, panel, set.pace), text = m.starts ? `Starts ${name}` : `Checks ${name}`;
  if (got === 'works') m.worked += dt;
  if (m.worked > (m.starts ? PRESSES : CHECKS)) {
    if (m.starts) around.tell(set.at, 'start');
    [m.worked, m.starts, m.next] = [0, false, EVERY * (0.7 + 0.6 * now.chance())];
    restsFrom(now);
  }
  return troubles(got, name) ?? say('works', text);
}

export function tends(now: Operator): Say {
  const { m, it: { set }, around } = now, { items } = around.layout, name = nameOf(around.layout, set.at), done = finished(now, set.at), hasTo = items.has(set.to), hasFrom = items.has(set.from);
  if (m.last === set.at) [m.starts, m.last] = [true, ''];
  const goes = hasTo ? suited(now, set.to, done) : [], unloads = goes.length ? takesFrom(now, set.at, goes, false, `Unloads ${name}`) : null;
  if (unloads) return unloads;
  const raws = hasFrom && !m.starts ? wanted(now, set.from, set.at) : [], gets = raws.length ? takesFrom(now, set.from, raws, true, `Gets a part for ${name}`) : null;
  if (gets) return gets;
  const no = done.length && !hasTo ? 'Has nowhere to put finished parts' : refusal(now, set.to, done) || refusal(now, set.at, hasFrom && set.from !== set.to ? around.offers(set.from) : []);
  const looks = no && !m.starts ? null : seesTo(now, name);
  if (looks) {
    m.spot = null;
    return looks;
  }
  if (no) restsFrom(now);
  waits(now, set.at, set.pace);
  if (no) return say('blocked', no);
  if (hasFrom && around.says(set.at)?.state === 'waits' && !around.allGoods().some((g) => g.on === set.at)) return say('waits', 'Waits for a part');
  return hasFrom || hasTo ? say('waits', `Waits for ${name}`) : say('works', `Looks after ${name}`);
}
