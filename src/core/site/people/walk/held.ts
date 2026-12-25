/** What keeps somebody from going on who would like to, as the user reads it. */
import type { Say } from '../../run/behaviour';
import { flows } from '../hands/rides';
import { nameOf, placeOf, say } from '../jobs/words';
import { PERSON } from '../person';
import { floorOf } from '../ways/floor';
import { trackOf, yawAt } from '../ways/track';
import { doorBefore } from './doors';
import { whoBlocks } from './others/aside';
import { someone } from './others/crowd';
import { WALL } from './others/meets';
import { type Try, type Walker, spotOf } from './walker';

/** They say so once they have stood for this long (s). */
const SAYS = 0.5;
/** A door that hasn't opened by now stays shut (s). */
export const SHUT = 4;
/** After so long nothing will come of it by itself (s), and sooner along a thing. They have got on once they are so far from where they began (m), and begin anew after they have done something else for so long (s). */
const LONG = 8, ALONG = 4, ON = 0.3, ELSE = 1;
/** Hands that are kept from getting on say so sooner, and what they wait for once they have been over a conveyor for so long (s). */
const HANDS = 2, OVER = 4;
/** Who is in their way is no further from them by then (m). */
const CLOSE = 1.6;

/** The door they stand before, on their line. */
export function doorOf(now: Walker): string | null {
  const { m, around: { layout } } = now, { x, y } = spotOf(now);
  return m.walk && doorBefore(now, x, y, yawAt(trackOf(m.walk.line, floorOf(layout)), m.walk.s), PERSON.r);
}

interface Keeper {
  what: 'door' | 'robot' | 'person';
  item: string;
}

/** What they wait for: a door, a robot, or somebody who is in their way or in the narrow stretch before them. */
function keeperOf(now: Walker): Keeper | null {
  const { m, around: { layout } } = now;
  if (!m.walk || m.stuck < SAYS) return null;
  const item = doorOf(now);
  if (item) return { what: 'door', item };
  const who = whoBlocks(now, trackOf(m.walk.line, floorOf(layout))), { x, y } = spotOf(now);
  if (who?.what === 'robot') return { what: 'robot', item: '' };
  return m.stop !== null || (who?.what === 'person' && Math.hypot(who.x - x, who.y - y) < CLOSE) ? { what: 'person', item: '' } : null;
}

function tryOf(now: Walker): Try {
  const { m, time } = now, { x, y } = spotOf(now), was = m.tries;
  if (was && time - was.last < ELSE && Math.hypot(x - was.x, y - was.y) < ON) {
    was.last = time;
    return was;
  }
  return (m.tries = { x, y, since: time, free: time, last: time });
}

/** Whether they have tried for long to get on from where they are, though nobody is in their way. */
export function isInVain(now: Walker): boolean {
  const own = tryOf(now);
  if (keeperOf(now)) own.free = now.time;
  return now.time - own.free > (now.m.met === WALL ? ALONG : LONG);
}

const FREE = say('waits', 'Waits until the way is free'), PASSES = say('waits', 'Waits for the robot to pass');

/** What keeps their hands from getting on: somebody, or what rides by where they want to set something down. */
export function handsHeldUp(now: Walker): Say | null {
  const { m: { deed, met }, around: { layout } } = now, who = deed && deed.held > SAYS ? someone(now, met) : undefined;
  if (who?.what === 'robot') return PASSES;
  if (who) return deed!.held > HANDS ? FREE : null;
  return deed?.does === 'put' && deed.step === 'reaches' && deed.time > OVER && flows(now, deed.item) ? say('waits', `Waits for room ${placeOf(layout, deed.item)}`) : null;
}

export function heldUp(now: Walker): Say | null {
  const { m, time, around: { layout } } = now, by = keeperOf(now);
  if (by?.what === 'door') return say(m.stuck > SHUT ? 'blocked' : 'waits', `Waits for ${nameOf(layout, by.item)} to open`);
  if (by?.what === 'robot') return PASSES;
  return by && m.tries && time - m.tries.since > LONG ? FREE : null;
}
