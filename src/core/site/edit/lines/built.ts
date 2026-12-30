/** What is built on a line is the same all along it: at its places, on the conveyors that bring parts for them, and in the booth round one. */
import { into } from '../../frames';
import type { Layout, Placed } from '../../layout';
import { NONE } from '../../line/places/start';
import { productOf } from '../../products/all';
import { stateAs } from '../../products/steps';
import type { Site } from '../../types';
import { changed } from '../change';
import { joined } from './joined';

const isPlace = (p: Placed | undefined): boolean => !!p?.ports.some((q) => q.line);

/** Whether a place stands in a booth: that has no ports, and brings nothing. */
function isRound({ item, kind, it: { set } }: Placed, place: Placed): boolean {
  const { x, y } = into(item.at, place.item.at);
  return 'product' in kind.fields && !kind.ports && !kind.brings && Math.abs(x) < Number(set.length) / 2 && Math.abs(y) < Number(set.width) / 2;
}

/** All that has to do with the same line as one of its things. */
export function alongWith(layout: Layout, id: string): Set<string> {
  const { items, site: { robots = [] } } = layout, one = items.get(id)!, places = [...items].filter(([, p]) => isPlace(p));
  const jobs = robots.map(({ set }) => ({ from: String(set?.from ?? ''), on: String(set?.on ?? '') })).filter(({ from, on }) => items.get(from)?.kind.brings && isPlace(items.get(on)));
  const starts = isPlace(one) ? [id] : one.kind.brings ? jobs.filter((j) => j.from === id).map((j) => j.on) : places.filter(([, p]) => isRound(one, p)).map(([at]) => at);
  const line = joined(layout, starts), brings = jobs.filter((j) => line.has(j.on)).map((j) => j.from), round = [...items].filter(([, p]) => places.some(([at, q]) => line.has(at) && isRound(p, q))).map(([at]) => at);
  return new Set([id, ...line, ...brings, ...round]);
}

/** Something else is built on the line of this thing: whatever is on it at the start is as far on as it was. */
export function builds(layout: Layout, id: string, what: string): Site {
  const to = productOf(what);
  return [...alongWith(layout, id)].reduce((site, one) => {
    const { set } = layout.items.get(one)!.it, from = productOf(set.product);
    const states = ['first', 'what'].filter((k) => k in set && set[k] !== NONE).map((k) => [k, stateAs(from, String(set[k]), to)] as const);
    return changed(site, one, { set: { ...Object.fromEntries(states), product: to.id } });
  }, layout.site);
}
