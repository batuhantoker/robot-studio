/** Sites round one conveyor with a line at each of its ends, and what tests of them ask. */
import { SIDE } from '@/core/site/belts/belt';
import { THICK } from '@/core/site/building/parts/shell';
import { flat, into, out } from '@/core/site/frames';
import type { Good, GoodId } from '@/core/site/goods';
import type { Kind } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import type { Plant } from '@/core/site/run/plant';
import type { Item, Settings, Site, Spot } from '@/core/site/types';
import { chain, item, joined, portsOf, site } from '../made';

interface Lines {
  /** Seconds between goods, how fast they come and go on, and the ways out whose line stops at its end. */
  every?: number;
  speed?: number;
  on?: number;
  hold?: readonly string[];
}

/** Every port, in its order, has a belt and a feed with its number: infeed-1 brings `what[0]` to the first way in. */
export function fed(id: string, set: Settings, what: readonly (GoodId | null)[], { every = 1, speed = 0.3, on = speed, hold = [] }: Lines = {}): Site {
  const it = item(id, 0, 0, 0, set), { width = 0.6, height = 0.85 } = set, common = { width, height, length: 1.5 }, end = { width: Math.max(0.3, Number(width)), height };
  return site(it, ...portsOf(it).flatMap((p, i): Item[] => {
    const n = i + 1, brings = what[i];
    if (p.way === 'out') return chain(p.at, [`belt-${n}`, { ...common, speed: on, hold: hold.includes(p.id) }], [`outfeed-${n}`, { ...end, speed: on }]);
    const belt = joined(`belt-${n}`, { ...common, speed }, 'out', p.at);
    return brings ? [belt, joined(`infeed-${n}`, { ...end, speed, what: brings, every }, 'out', portsOf(belt)[0].at)] : [belt];
  }));
}

/** The same site with other settings for one of its items. */
export const but = (plant: Plant, id: string, set: Settings): Site =>
  ({ ...plant.layout.site, items: plant.layout.site.items.map((i) => (i.id === id ? { ...i, set: { ...i.set, ...set } } : i)) });

export const count = (plant: Plant, id: string): number => (plant.memory(id) as { count: number }).count;

/** A good that someone sets down on an item at a spot in its frame, or at the first place it has; null where it can't lie. */
export function lay(plant: Plant, what: GoodId, on: string, at?: Spot & { z: number }): Good | null {
  const g = plant.make(what, on, { x: 99, y: 0, z: 0, yaw: 0 });
  plant.move(g, null, 'hand');
  const to = at ? out(plant.layout.items.get(on)!.item.at, at) : plant.places(g, on)[0];
  if (to && plant.put(g, on, to)) return g;
  plant.drop(g);
  return null;
}

/** How many goods are lost on an item by these settings, one after the other, with some time before each. */
export function lostBy(plant: Plant, id: string, sets: readonly Settings[], before = 5.3): number {
  let lost = 0;
  for (const set of sets) {
    plant.advance(before);
    lost += plant.goods.size;
    plant.refit(but(plant, id, set));
    lost -= plant.goods.size;
  }
  return lost;
}

/** A spot near `face` where a conveyor stands in a wall that begins there, and none of what it opens goes right through that; not when it ends in the wall. */
export function shutAt(kind: Kind, set: Settings, face: Spot, near: number): Spot | undefined {
  const it = made(kind, item('x-1', 0, 0, 0, set)), deep = (p: Spot) => into(face, p).x, steps = Array.from({ length: 11 }, (_, i) => i / 10 - 0.5);
  const ends = kind.ports!(it).map(({ at, width }) => [1, -1].map((side) => deep(out(at, flat(0, side * (width / 2 + SIDE))))));
  if (ends.some((xs) => Math.min(...xs) < THICK && Math.max(...xs) > 0)) return undefined;
  const open = kind.opens!(it).filter(({ at, size: [l, w] }) => {
    const xs = [[l, w], [l, -w], [-l, w], [-l, -w]].map(([x, y]) => deep(out(at, flat(x / 2, y / 2))));
    return Math.min(...xs) < 0 && Math.max(...xs) > THICK;
  });
  const inside = (p: Spot) => open.some(({ at, size: [l, w] }) => { const q = into(at, p); return Math.abs(q.x) < l / 2 + 1e-9 && Math.abs(q.y) < w / 2 + 1e-9; });
  const spots = kind.solids(it).flatMap(({ at, size: [l, w] }) => steps.flatMap((i) => steps.map((j) => out(at, flat(i * l, j * w)))));
  return spots.find((p) => deep(p) > 0 && deep(p) < THICK && Math.hypot(p.x - face.x, p.y - face.y) < near && !inside(p));
}
