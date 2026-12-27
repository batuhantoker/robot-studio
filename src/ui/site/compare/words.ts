/** How a comparison of arms is told. */
import { advice } from '../../../app/site/compare/advice';
import { type Compared, type Listed, busyIn, nextIn, triedIn } from '../../../app/site/compare/comparison';
import { type Tried, type Unable, isAble } from '../../../app/site/compare/tried';
import { STRETCH } from '../../../app/site/trial/counts';
import { sum } from '../../../core/cost/words';
import type { Total } from '../../../core/cost/types';
import { EFFECTOR_KINDS } from '../../../core/robot/effectors/kinds';

/** Robots are compressed for the way, to about so much of their size. */
const PACKED = 0.4;

export const priceOf = (cost: Total): string => (cost.unpriced ? 'Its price isn’t known' : `${sum(cost)}${cost.estimate ? ', partly an estimate' : ''}`);

export interface Told {
  /** Beside its name. */
  makes: string;
  /** Under it. */
  says: string;
  look: 'waits' | 'runs' | 'able' | 'unable';
}

export function toldOf({ goes, cost }: Pick<Listed, 'goes' | 'cost'>): Told {
  if (!goes || goes === 'waits') return { makes: 'Waits', says: priceOf(cost), look: 'waits' };
  if (goes === 'runs') return { makes: 'Trying…', says: priceOf(cost), look: 'runs' };
  if ('fails' in goes) return { makes: 'Not tried', says: `That didn’t work out: ${goes.fails}`, look: 'unable' };
  return isAble(goes) ? { makes: `${Math.round(goes.rate)} an hour`, says: priceOf(goes.cost), look: 'able' } : { makes: 'Can’t', says: goes.why, look: 'unable' };
}

export const jobOf = ({ does, tool }: Pick<Compared, 'does' | 'tool'>): string =>
  `The job: ${does}, with a ${EFFECTOR_KINDS[tool].label.toLowerCase()}. Each arm stands where it does that best, and the stage runs with it for ${STRETCH} minutes.`;

/** Those that can't do it, by their names. */
export const unableIn = (now: Compared): Unable[] =>
  [...now.out, ...triedIn(now).filter((t: Tried): t is Unable => !isAble(t))].sort((a, b) => a.title.localeCompare(b.title));

/** Those worth a row: what can't do it has none, but for the one that has the job. */
export const shownIn = (now: Compared, here: string | null): Listed[] =>
  now.arms.filter(({ id, goes }) => goes && (id === here || typeof goes !== 'object' || !('why' in goes)));

/** What there is to say of all of them: what is being done, and then which to take. */
export function saysOf(now: Compared, here: string | null): string[] {
  const busy = busyIn(now).length, begun = now.arms.filter((a) => a.goes).length, all = triedIn(now), left = now.arms.length - begun;
  if (!Array.isArray(now.needs)) return [now.needs ?? 'Looking at what the job asks for…'];
  if (busy) return [`${begun - busy} of ${begun} tried…`];
  if (!all.length) return [now.arms.length ? 'None of them has been tried.' : 'None of them can do it.'];
  return [...advice(all, here), ...(left ? [`${left} more haven’t been tried yet.`] : [])];
}

/** What is left to try; null once that is nothing. */
export function leftOf(now: Compared): { label: string; says: string } | null {
  const left = now.arms.filter((a) => !a.goes).length, next = nextIn(now), begun = left < now.arms.length;
  if (!left) return null;
  const load = Math.max(1, Math.round(PACKED * next.reduce((all, a) => all + a.megabytes, 0)));
  return { label: `Try ${next.length}${begun ? ' more' : ''}`, says: `The cheapest of the ${left} that ${begun ? 'are left' : 'may be able to do it'}, about ${load} MB to load.` };
}

/** "vention.io" */
export const siteOf = (link: string): string => new URL(link).hostname.replace(/^www\./, '');
