/** What somebody who works at one place gets for it, and takes away from it. */
import type { Good } from '../../goods';
import type { Say } from '../../run/behaviour';
import { restsFrom } from '../hands/busy';
import type { Walker } from '../walk/walker';
import type { WorkerMemory } from './day';
import { paceWith } from './heavy';
import { refusal } from './suits';
import { bring, fetch, stops } from './trip';
import { waits, waitsNoMore } from './wait';
import { aGood, nameOf, placeOf, say, troubles } from './words';

export interface OperatorSet extends Record<string, number | string> {
  at: string;
  from: string;
  to: string;
  pace: number;
  look: number;
}

export interface OperatorMemory extends WorkerMemory {
  /** What they hold is for the place they work at; else it is done and goes on. */
  raw: boolean;
  /** They have put a part in, and see to it that the machine starts. */
  starts: boolean;
  /** Seconds they have worked at something, and until they look at the panel again. */
  worked: number;
  next: number;
  /** What they have worked on already, on a bench. */
  done: string[];
}

export type Operator = Walker<OperatorMemory> & { readonly it: { readonly set: OperatorSet } };

/** Get one of these from an item; null when none of them can be had now. */
export function takesFrom(now: Operator, item: string, goods: readonly Good[], raw: boolean, text: string): Say | null {
  const { m, it: { set }, around: { layout } } = now;
  restsFrom(now);
  const got = fetch(now, item, goods, set.pace);
  if (got === 'none') return null;
  if (m.deed) waitsNoMore(now);
  m.raw = raw;
  return troubles(got, nameOf(layout, item)) ?? say(got === 'waits' ? 'waits' : 'works', text);
}

/** Bring what they hold to where it belongs. */
export function carriesOn(now: Operator): Say {
  const { m, it: { set }, around: { layout } } = now, good = now.goods()[0], to = m.raw ? set.at : set.to, name = aGood(good.what), pace = paceWith(good, set.pace);
  if (!layout.items.has(to)) return stops(now, `Has nowhere to put ${name}`);
  const no = refusal(now, to, [good]);
  if (no) return stops(now, no);
  const where = nameOf(layout, to), got = bring(now, to, pace), loads = m.raw && layout.items.get(to)!.kind.group === 'machines';
  if (got === 'none' && !m.deed) waits(now, to, pace);
  else if (got === 'busy') m.spot = null;
  if (got === 'none' || (got === 'waits' && m.spot)) return say('waits', loads ? `Waits for ${where}` : `Waits for room ${placeOf(layout, to)}`);
  return troubles(got, where) ?? say('works', loads ? `Loads ${where}` : `Carries ${name} to ${where}`);
}
