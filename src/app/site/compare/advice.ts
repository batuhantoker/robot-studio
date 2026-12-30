/** Which arm to take of those that were tried, and why. */
import { EVEN, cheapest, quickest } from '../../../core/cost/choice';
import { listed } from '../../../core/site/file/words';
import { type Able, type Tried, isAble } from './tried';

/** Of those that make about as much as the quickest the one that costs least, and of several like that the one that is `here`; null where none can do it. */
export const best = (all: readonly Tried[], here: string | null = null): Able | null => cheapest(quickest(all.filter(isAble)).sort((a, b) => Number(b.arm === here) - Number(a.arm === here)));

/** In a few sentences, the one to take in the first; `here` is the arm that has the job now. */
export function advice(all: readonly Tried[], here: string | null = null): string[] {
  const able = all.filter(isAble).sort((a, b) => b.rate - a.rate), its = best(all, here);
  if (!its) return ['None of them can do it.'];
  const even = quickest(able), least = cheapest([its, ...able])!, open = even.filter((a) => a.cost.unpriced), less = Math.round(100 * (1 - least.rate / Math.max(...able.map((a) => a.rate))));
  const take = `${its.arm === here ? 'Keep' : 'Take'} the ${its.title}`, names = (some: readonly Able[]) => listed(some.map((a) => a.title)), then = `With it: ${its.verdict}`;
  if (able.length === 1) return [...(all.length > 1 ? [`Only the ${its.title} can do it.`] : []), then];
  return [
    ...(even.length === 1 ? [`${take}: it makes the most.`, then]
      : its.cost.unpriced ? [`The ${names(even)} make the most. What they cost isn’t known.`]
      : [`${take}: of the ${even.length} that make the most, it costs the least.`, then]),
    ...(open.length && !its.cost.unpriced ? [`What the ${names(open)} cost${open.length > 1 ? '' : 's'} isn’t known.`] : []),
    ...(least !== its && !least.cost.unpriced ? [`The ${least.title} costs the least of all, and makes ${less}% less than the quickest.`] : []),
    ...(even.length > 1 ? [`What is within ${Math.round(100 * EVEN)}% of the most counts as the same.`] : []),
  ];
}
