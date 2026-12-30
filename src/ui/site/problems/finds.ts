/** The button of a problem that goes away once robots stand better: they are tried at other places. */
import type { Problem } from '../../../core/site/check/problem';
import { BEST, BETTER, FREE, looking, toBest, toBetter, toFree } from '../compare/tries';
import type { Desk } from '../desk';

export interface Finds {
  label: string;
  title: string;
  run(): Promise<void>;
}

/** Null where nobody would know how, or nothing better was found. What is found for a robot that can't do its job is found for all the others among these problems too. */
export function findsFor(desk: Pick<Desk, 'site' | 'trials' | 'note' | 'see'>, { seeks, eases }: Problem, all: readonly Problem[]): Finds | null {
  const { places } = desk.trials, says = looking(places);
  if (seeks && places.can(seeks)) {
    const keys = places.alongWith(seeks, all.flatMap((p) => p.seeks ?? [])), label = places.isFor(seeks) ? says : keys.length > 1 ? 'Find places' : 'Find a place';
    return keys.length ? { label, title: FREE, run: () => toFree(desk, keys) } : { label, title: BEST, run: () => toBest(desk, seeks) };
  }
  if (!eases || !places.worth.includes(eases)) return null;
  return { label: places.looking?.at.includes(eases) ? says : 'Find better places', title: BETTER, run: () => toBetter(desk, places.worth) };
}
