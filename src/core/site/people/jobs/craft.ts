/** Working at a bench: on what lies there, one after the other, or on something of their own. */
import { out } from '../../frames';
import type { Good } from '../../goods';
import type { Say } from '../../run/behaviour';
import { topOf } from '../../solids';
import type { Pose } from '../../types';
import { type Work, restsFrom, worksAt } from '../hands/busy';
import { type Operator, takesFrom } from './errands';
import { hasRoom, openTo, toWork } from './stands';
import { refusal, suited } from './suits';
import { waits } from './wait';
import { nameOf, say, troubles } from './words';

/** Seconds they work on a thing. */
const WORKS = 10;

/** A good on the bench, and where they stand for it. */
const workOn = (now: Operator, bench: string, { size }: Good, on: Pose): Work =>
  ({ stand: toWork(now, now.around.layout.items.get(bench)!, on), at: [on.x, on.y, on.z + size[2]], apart: Math.min(0.3, size[1] + 0.06) });

/** Nothing in particular, at the middle of the bench. */
function workAt(now: Operator, bench: string): Work {
  const placed = now.around.layout.items.get(bench)!, all = openTo(now, placed), stand = all.find((s) => hasRoom(now, s)) ?? all[0], top = Math.max(0.8, ...placed.solids.filter((s) => s.top).map(topOf)), { x, y } = out(stand, { x: 0.5, y: 0, yaw: 0 });
  return { stand, at: [x, y, top + 0.07], apart: 0.26 };
}

export function crafts(now: Operator): Say {
  const { m, it: { set }, around, dt } = now, { items } = around.layout, name = nameOf(around.layout, set.at), there = around.offers(set.at), hasFrom = items.has(set.from);
  m.done = m.done.filter((id) => there.some((g) => g.id === id));
  const next = there.find((g) => !m.done.includes(g.id)), ready = there.filter((g) => m.done.includes(g.id));
  const goes = items.has(set.to) && !m.worked ? suited(now, set.to, ready) : [], away = goes.length ? takesFrom(now, set.at, goes, false, `Takes a part from ${name}`) : null;
  if (away) return away;
  const all = hasFrom && !next && !m.worked ? around.offers(set.from) : [], some = suited(now, set.at, all), gets = some.length && around.places(some[0], set.at).length ? takesFrom(now, set.from, some, true, `Gets a part for ${name}`) : null;
  if (gets) return gets;
  const no = next || m.worked ? '' : refusal(now, set.to, ready) || refusal(now, set.at, all);
  if (no) {
    restsFrom(now);
    waits(now, set.at, set.pace);
    return say('blocked', no);
  }
  const got = worksAt(now, next ? workOn(now, set.at, next, around.where(next)) : workAt(now, set.at), set.pace);
  if (got === 'works') m.worked += dt;
  if (m.worked > WORKS) {
    if (next) m.done.push(next.id);
    m.worked = 0;
    // On to the next thing, which may lie further along.
    if (next || hasFrom) restsFrom(now);
  }
  return troubles(got, name) ?? say('works', `Works at ${name}`);
}
