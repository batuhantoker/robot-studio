/** What has come of looking for better places at a line, in words. */
import { called } from '../../../edit/change';
import { listed } from '../../../file/words';
import type { Layout } from '../../../layout';
import { builtAt } from '../../../line/built';
import { aOf, capital } from '../../../products/words';
import type { Found } from './station';

const nameOn = ({ items }: Layout, on: string): string => called(items.get(on)!.item);

/** "on Welding", "at 4 places". */
const at = (layout: Layout, ons: readonly string[]): string => (ons.length > 2 ? `at ${ons.length} places` : `on ${listed(ons.map((on) => nameOn(layout, on)))}`);

/** What is built there, unless that differs. */
function oneOf(layout: Layout, ons: readonly string[]): string {
  const [first, ...others] = new Set(ons.map((on) => aOf(builtAt(layout, on))));
  return others.length ? 'each one' : first;
}

/** What it takes besides robots that stand elsewhere: more time, or more room. */
export function costs(was: Layout, found: readonly Found[]): string[] {
  const before = (on: string) => was.items.get(on)!.it.set, twice = found.filter(({ on, set }) => set.stops === '2' && before(on).stops !== '2');
  return [
    ...(twice.length ? [`each one stops twice on ${listed(twice.map(({ on }) => nameOn(was, on)))}`] : []),
    ...found.filter(({ set }) => set.length).map(({ on, set }) => `${nameOn(was, on)} is ${+(Number(set.length) - Number(before(on).length)).toFixed(2)} m longer`),
  ];
}

/** `isAll` is whether nothing is left out anywhere any more, also where nothing was found. */
export function told(was: Layout, found: readonly Found[], isAll: boolean): string {
  const ons = found.map(({ on }) => on), more = listed(costs(was, found));
  return `${isAll ? 'All' : 'More'} of ${oneOf(was, ons)} gets done ${at(was, ons)} now.${more && ` ${capital(more)}.`}`;
}

export const toldAll = (layout: Layout, ons: readonly string[]): string => `All of ${oneOf(layout, ons)} gets done ${at(layout, ons)} already.`;
