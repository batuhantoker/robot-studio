/** What is missing for a pallet to be changed: a loading dock, and a truck that gets from the pallet to it. */
import { landed } from '../edit/landing/where';
import type { Robots } from '../edit/place';
import { flat, out } from '../frames';
import { kindOf } from '../kinds';
import { type Layout, type Placed, layout as laidOut } from '../layout';
import { serviceOf } from '../trucks/served';
import { NOBODY, leadsOn } from '../trucks/ways/onward';
import { routeTo } from '../trucks/ways/route';
import type { Site, Spot } from '../types';
import type { Problem } from './problem';

/** So far from a pallet a dock is looked for, the second where there is no room to turn between them; and a truck is parked beside its door, so far in from it and to its side (m). */
const AWAY = [4, 6.5], IN = 1.3, ASIDE = 2.4;

const all = ({ items }: Layout, kind: string): Placed[] => [...items.values()].filter((p) => p.kind.id === kind);
const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);

/** With a new one as near to a spot as it can stand; null when the stage is full. */
function put(layout: Layout, robots: Robots, kind: string, { x, y, yaw }: Spot): { next: Layout; at: Spot } | null {
  const { site, id } = landed(layout, kindOf(kind)!, { view: { x, y, yaw: yaw + Math.PI / 2 }, picked: [], robots });
  if (!id) return null;
  const next = laidOut(site);
  return { next, at: next.items.get(id)!.item.at };
}

/** With a dock, on any side of a spot, the nearest first. */
function* docked(layout: Layout, robots: Robots, { x, y }: Spot): Generator<Layout> {
  if (all(layout, 'dock').length) return yield layout;
  for (const by of AWAY) {
    const docks = [0, 1, 2, 3].flatMap((side) => put(layout, robots, 'dock', out({ x, y, yaw: (side * Math.PI) / 2 }, flat(by))) ?? []);
    for (const { next } of docks.sort((a, b) => far(a.at, { x, y, yaw: 0 }) - far(b.at, { x, y, yaw: 0 }))) yield next;
  }
}

/** With a truck that gets to a pallet and on from there to a dock; null when none does. */
function fetched(layout: Layout, robots: Robots, pallet: string): Site | null {
  const docks = all(layout, 'dock'), ids = docks.map((d) => d.item.id);
  const gets = (next: Layout) => all(next, 'truck').some(({ item: { at } }) => { const under = leadsOn(next, pallet, ids); return under.length && routeTo(next, { at, berth: null }, under, NOBODY); });
  if (!leadsOn(layout, pallet, ids).length) return null;
  if (all(layout, 'truck').length) return gets(layout) ? layout.site : null;
  for (const { item: { at } } of docks) for (const side of [1, -1]) {
    const made = put(layout, robots, 'truck', out(at, flat(-IN, side * ASIDE)));
    if (made && gets(made.next)) return made.next.site;
  }
  return null;
}

/** For a pallet that nobody changes, or a truck that has nowhere to take one. */
export function service(layout: Layout, robots: Robots, id: string): Pick<Problem, 'label' | 'tries'> {
  const { truck, dock } = serviceOf(layout), { kind, item: { at } } = layout.items.get(id)!, pallets = kind.id === 'pallet' ? [id] : all(layout, 'pallet').sort((a, b) => far(a.item.at, at) - far(b.item.at, at)).map((p) => p.item.id);
  const tries = pallets.map((pallet) => () => {
    for (const next of docked(layout, robots, layout.items.get(pallet)!.item.at)) {
      const site = fetched(next, robots, pallet);
      if (site) return site;
    }
    return layout.site;
  });
  return { label: truck ? 'Add a loading dock' : dock ? 'Add a pallet truck' : 'Add a truck and a dock', tries };
}
