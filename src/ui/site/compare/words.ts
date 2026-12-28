/** How a comparison of arms is told. */
import { advice } from '../../../app/site/compare/advice';
import { type Compared, type Listed, busyIn, nextIn, triedIn } from '../../../app/site/compare/comparison';
import { type Able, type Tried, type Unable, isAble } from '../../../app/site/compare/tried';
import { STRETCH } from '../../../app/site/trial/counts';
import type { Total } from '../../../core/cost/types';
import { sum } from '../../../core/cost/words';
import { named } from '../../../core/purpose/work';
import { hourly } from '../../../core/site/run/counts/duration';
import { DONE } from '../../../core/site/surface/finishes';
import { coversBy } from '../../../core/site/surface/tools';
import type { EffectorKind } from '../../../core/robot/schema/types';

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
  return isAble(goes) ? { makes: `${hourly(goes.rate)} an hour`, says: priceOf(goes.cost), look: 'able' } : { makes: 'Can’t', says: goes.why, look: 'unable' };
}

export const jobOf = ({ does, tool }: Pick<Compared, 'does' | 'tool'>): string =>
  `The job: ${does}, with ${named(tool)}. Each arm stands where it does that best, and the stage runs with it ${coversBy(tool) ? 'until it has done a whole part' : `for ${STRETCH} minutes`}.`;

/** What there is to say of one that can do it, once it is opened. */
export function aboutOf({ verdict, works, gets }: Pick<Able, 'verdict' | 'works' | 'gets'>, tool: EffectorKind): string {
  const covers = coversBy(tool), share = (v: number) => `${Math.round(100 * v)}%`;
  return [verdict, covers && gets !== undefined && `It gets ${share(gets)} of the part ${DONE[covers.does][1]}.`, `The robot is at work ${share(works)} of the time.`].filter(Boolean).join(' ');
}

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
