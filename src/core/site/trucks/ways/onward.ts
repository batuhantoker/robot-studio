/** From where a truck gets on: a pallet it can go under is of no use if it can't take it anywhere. */
import type { Layout } from '../../layout';
import type { There } from './along';
import { type Berth, berthsAt } from './berth';
import { routeTo } from './route';

/** As if there were nobody on the stage. */
export const NOBODY: There = { blocks: [], others: [] };

const onward = new WeakMap<Layout, Map<string, readonly Berth[]>>();

const berthsOf = ({ items }: Layout, id: string): Berth[] => { const placed = items.get(id); return placed ? berthsAt(placed) : []; };

/** The berths of a thing from which there is a way on to one of some others, whoever stands there now. */
export function leadsOn(layout: Layout, item: string, to: readonly string[]): readonly Berth[] {
  const all = onward.get(layout) ?? new Map<string, readonly Berth[]>(), key = [item, ...to].join(' ');
  const good = all.get(key) ?? berthsOf(layout, item).filter((berth) => routeTo(layout, { at: berth, berth }, to.flatMap((id) => berthsOf(layout, id)), NOBODY));
  onward.set(layout, all.set(key, good));
  return good;
}
