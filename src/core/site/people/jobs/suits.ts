/** Which goods somebody can ever set down at a place: some things only take certain ones, and some none at all. */
import type { Good, GoodId } from '../../goods';
import type { Placed } from '../../layout';
import type { Around } from '../../run/behaviour';
import { aGood, placeOf } from './words';

/** Anyone who can see the stage. */
export interface Seer {
  readonly around: Pick<Around, 'layout' | 'allGoods' | 'places' | 'says'>;
}

/** The goods a thing lists places for or doesn't, and those it had one for when it was empty. */
interface Known {
  lists: Map<GoodId, boolean>;
  took: Set<GoodId>;
}

const kept = new WeakMap<Placed, Known>();

const isEmpty = ({ around }: Seer, item: string): boolean => around.allGoods().every((g) => g.on !== item);

/** Whether it has a place for goods like this one, be it free now or not. */
function holds(now: Seer, placed: Placed, good: Good): boolean {
  const known = kept.get(placed) ?? { lists: new Map<GoodId, boolean>(), took: new Set<GoodId>() }, { kind, it, solids, ports, item: { id } } = placed, { what } = good;
  kept.set(placed, known);
  if (!known.lists.has(what)) known.lists.set(what, kind.nests ? kind.nests(it, good).length > 0 : solids.some((s) => s.top));
  if (!known.lists.get(what) || known.took.has(what) || kind.group === 'machines' || ports.length || !isEmpty(now, id)) return known.lists.get(what)!;
  // Where there is no room although nothing lies there, none will come: a lamp or a back panel is in the way.
  if (now.around.places(good, id).length) known.took.add(what);
  return known.took.has(what);
}

/** Those of some goods that could ever go there. */
export function suited(now: Seer, to: string, goods: readonly Good[]): readonly Good[] {
  const placed = now.around.layout.items.get(to), can = new Map<GoodId, boolean>();
  if (!placed) return goods;
  for (const g of goods) if (!can.has(g.what)) can.set(g.what, holds(now, placed, g));
  return goods.filter((g) => can.get(g.what));
}

/** Why none of them can ever go there; '' when one can, or there are none. */
export function refusal(now: Seer, to: string, goods: readonly Good[]): string {
  const { around, around: { layout } } = now, [good] = goods;
  if (!good || !layout.items.has(to)) return '';
  if (!suited(now, to, goods).length) return `Can’t put ${aGood(good.what)} ${placeOf(layout, to)}`;
  // A machine that has nothing in it and still no place for them doesn't work on them once more.
  const isLeft = goods.every((g) => g.done.length > 0) && around.says(to)?.state === 'waits' && layout.items.get(to)!.kind.group === 'machines' && isEmpty(now, to) && goods.every((g) => !around.places(g, to).length);
  return isLeft ? `Can’t put a finished part ${placeOf(layout, to)}` : '';
}
