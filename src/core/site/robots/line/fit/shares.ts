/** Who puts which panel on: whoever has it brought, and of more than one the nearest to where it goes. */
import type { Layout } from '../../../layout';
import { FIT, PIECES } from '../../../line/crafts/fit';
import type { PanelId } from '../../../products/car/panels';
import type { Feet } from '../at-line';
import { shareOf } from '../shares';

/** What is brought there, by turns; nothing by what isn't a conveyor for panels. */
export function broughtBy({ items }: Layout, from: string): PanelId[] {
  const there = items.get(from);
  return there?.kind.panels?.(there.it).map(({ what }) => what) ?? [];
}

/** Whether another robot that comes first takes from the same conveyor: they would be in each other's way there. */
export const isShared = ({ site: { robots = [] } }: Layout, from: string, key: string): boolean => robots.find((r) => r.set?.from === from && r.set.on)?.key !== key;

/** What falls to one of them, and at which stop. */
export function piecesOf(layout: Layout, on: string, feet: Feet): { i: number; stop: number }[] {
  const { all, from, me } = feet(), there = layout.items.get(on), stops = there?.kind.cars?.(there.it), brought = from.map((id, k) => (from.indexOf(id) === k ? broughtBy(layout, id) : []));
  if (!there || !stops || me < 0) return [];
  return brought[me].flatMap((what) => {
    const i = PIECES.indexOf(what), some = all.map((_, k) => k).filter((k) => brought[k].includes(what));
    return shareOf([FIT.at[i]], there.item.at, stops, some.map((k) => all[k]), some.indexOf(me)).flatMap((mine, stop) => (mine.length ? [{ i, stop }] : []));
  });
}
