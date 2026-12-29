/** Someone who walks about: on to one thing after the other all over the floor, with a look at each. */
import { rng } from '../../../math/random/rng';
import type { Say } from '../../run/behaviour';
import { nameOf, say } from '../jobs/words';
import { isInside } from '../walk/cells';
import { go } from '../walk/go';
import { does, halt, spotOf } from '../walk/walker';
import { type Sight, sightsFor } from './sights';
import type { Me } from './stroller';

/** Seconds until they think again where they got nowhere, and after how many times in a row they say so. */
const AGAIN = 1.5, SAYS = 4;
/** So much shorter or longer one look is than another, and so much shorter where there is nothing to see. */
const VARIES = 0.4, NOTHING = 0.3;
/** They keep in mind so many they have been to. */
const KEEPS = 12;

export const ABOUT = say('works', 'Walks about');

const withLast = (seen: readonly string[], ids: readonly string[]): string[] => [...seen.filter((id) => !ids.includes(id)), ...ids].slice(-KEEPS);

/** "Walks to Belt 2", "Looks at Belt 2". */
function telling({ m: { sees }, around: { layout } }: Me, goes: boolean): Say {
  if (!sees) return goes ? ABOUT : say('works', 'Looks round');
  if (!layout.items.has(sees)) return say('works', goes ? 'Walks to the robot' : 'Watches the robot');
  return say('works', `${goes ? 'Walks to' : 'Looks at'} ${nameOf(layout, sees)}`);
}

/** They got nowhere: on to something else in a moment. */
function givesUp(now: Me, all: readonly Sight[]): Say {
  const { m, time } = now;
  halt(m);
  m.seen = withLast(m.seen, [...new Set(all.map((s) => s.id))]);
  [m.spot, m.sees, m.picks, m.fails, m.lost] = [null, '', m.picks + 1, m.fails + 1, Math.max(m.lost, time + AGAIN)];
  return m.fails < SAYS ? telling(now, false) : say('blocked', 'Can’t get anywhere from here');
}

/** One step of it. */
export function walksAbout(now: Me): Say {
  const { m, it: { set }, dt } = now;
  if (m.stay > 0) {
    m.stay = Math.max(0, m.stay - dt);
    does(m, 'stands', dt);
    return telling(now, false);
  }
  // Who has been put into a cell gets out of there first.
  if (!m.spot) m.strolls = !isInside(now.around.layout, spotOf(now));
  const all: Sight[] = m.spot ? [{ id: m.sees, at: m.spot }] : sightsFor(now), got = go(now, all.map((s) => s.at), set.pace);
  if (got === 'none') return givesUp(now, all);
  if (!m.spot) {
    const to = m.walk ? all.find((s) => s.at === m.walk!.goal) : got === 'there' ? all[0] : undefined;
    // Others look for a way in this step.
    if (!to) return m.say;
    const { id, at: { x, y, yaw } } = to;
    [m.sees, m.spot, m.seen, m.picks] = [id, { x, y, yaw }, withLast(m.seen, [id]), m.picks + 1];
  }
  if (got === 'there') [m.stay, m.spot, m.fails] = [set.stays * (m.sees ? 1 : NOTHING) * (1 - VARIES + 2 * VARIES * rng(m.picks)()), null, 0];
  return telling(now, true);
}
