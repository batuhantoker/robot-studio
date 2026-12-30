/** The button of a problem that goes away once robots stand better: they are tried at other places. */
import type { Problem } from '../../../core/site/check/problem';
import { BEST, BETTER, toBest, toBetter } from '../compare/tries';
import type { Desk } from '../desk';

export interface Finds {
  label: string;
  title: string;
  run(): Promise<void>;
}

/** Null where nobody would know how, or nothing better was found. */
export function findsFor(desk: Pick<Desk, 'site' | 'trials' | 'note' | 'see'>, { seeks, eases }: Problem): Finds | null {
  const { places } = desk.trials, { at = [], through = 0 } = places.looking ?? {};
  if (seeks && places.can(seeks)) return { label: places.isFor(seeks) ? 'Looking…' : 'Find a place', title: BEST, run: () => toBest(desk, seeks) };
  if (!eases || !places.worth.includes(eases)) return null;
  return { label: !at.includes(eases) ? 'Find better places' : at.length > 1 ? `Looking… ${through} of ${at.length}` : 'Looking…', title: BETTER, run: () => toBetter(desk, places.worth) };
}
