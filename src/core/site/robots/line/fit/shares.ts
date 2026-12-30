/** Who puts which panel on: whoever has it brought, and of more than one the nearest to where it goes. */
import type { Layout } from '../../../layout';
import { builtAt } from '../../../line/built';
import { nameIn, productIn } from '../../../products/all';
import { shareOf } from '../shares';
import type { Feet } from '../task';

/** What is brought there, by turns; nothing by what isn't a conveyor for panels. */
export function broughtBy({ items }: Layout, from: string): string[] {
  const there = items.get(from);
  return there?.kind.brings?.(there.it).map(({ what }) => what) ?? [];
}

/** Whether another robot that comes first takes from the same conveyor: they would be in each other's way there. */
export const isShared = ({ site: { robots = [] } }: Layout, from: string, key: string): boolean => robots.find((r) => r.set?.from === from && r.set.on)?.key !== key;

/** What falls to one of them, and at which stop. */
export function piecesOf(layout: Layout, on: string, feet: Feet): { i: number; stop: number }[] {
  const { all, from, me } = feet(), there = layout.items.get(on), product = builtAt(layout, on), stops = there?.kind.stops?.(there.it), brought = from.map((id, k) => (from.indexOf(id) === k ? broughtBy(layout, id) : []));
  if (!there || !stops || me < 0) return [];
  // What is made for something else is of no use here.
  return brought[me].filter((what) => productIn(what) === product).flatMap((what) => {
    const i = product.pieces.indexOf(nameIn(what)), some = all.map((_, k) => k).filter((k) => brought[k].includes(what));
    return shareOf([product.parts[nameIn(what)].hold.p], there.item.at, stops, some.map((k) => all[k]), some.indexOf(me)).flatMap((mine, stop) => (mine.length ? [{ i, stop }] : []));
  });
}
