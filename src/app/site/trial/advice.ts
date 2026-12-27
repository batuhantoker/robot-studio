/** Which arm to take of those that were tried, and why. */
import { EVEN, cheapest, quickest } from '../../../core/cost/choice';
import { listed } from '../../../core/site/file/read';
import { type Able, type Tried, isAble } from './compare';

/** Of those that make about as much as the quickest the one that costs least; null where none can do it. */
export const best = (all: readonly Tried[]): Able | null => cheapest(quickest(all.filter(isAble)));

/** In a few sentences, the one to take in the first. */
export function advice(all: readonly Tried[]): string[] {
  const able = all.filter(isAble).sort((a, b) => b.rate - a.rate), its = best(all);
  if (!its) return ['None of them can do it.'];
  const even = quickest(able), least = cheapest(able)!, open = even.filter((a) => a.cost.unpriced), less = Math.round(100 * (1 - least.rate / Math.max(...able.map((a) => a.rate))));
  const names = (some: readonly Able[]) => listed(some.map((a) => a.title)), then = `With it: ${its.verdict}`;
  if (able.length === 1) return [...(all.length > 1 ? [`Only the ${its.title} can do it.`] : []), then];
  return [
    ...(even.length === 1 ? [`Take the ${its.title}: it makes the most.`, then]
      : its.cost.unpriced ? [`The ${names(even)} make the most. What they cost isn’t known.`]
      : [`Take the ${its.title}: of the ${even.length} that make the most, it costs the least.`, then]),
    ...(open.length && !its.cost.unpriced ? [`What the ${names(open)} cost${open.length > 1 ? '' : 's'} isn’t known.`] : []),
    ...(least !== its && !least.cost.unpriced ? [`The ${least.title} costs the least of all, and makes ${less}% less than the quickest.`] : []),
    ...(even.length > 1 ? [`What is within ${Math.round(100 * EVEN)}% of the most counts as the same.`] : []),
  ];
}
