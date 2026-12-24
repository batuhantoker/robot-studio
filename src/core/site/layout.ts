/** A site worked out: every item with its kind, its shape and ports on the stage, and which conveyor leads into which. */
import { out, turned } from './frames';
import type { Kind, Made, Port, Solid } from './kind';
import { kindOf, made } from './kinds';
import type { Item, Site } from './types';

export interface Placed {
  item: Item;
  kind: Kind;
  it: Made;
  /** On the stage, as the solids are. */
  ports: Port[];
  solids: Solid[];
}

export interface Joint {
  item: string;
  port: string;
}

export interface Layout {
  site: Site;
  items: ReadonlyMap<string, Placed>;
  /** What a port that leads out leads into, by `end`. */
  next: ReadonlyMap<string, Joint>;
}

export const end = (item: string, port: string): string => `${item}.${port}`;

/** How far two ends may be apart and still join: metres on the floor, metres in height, radians. */
export const JOIN = { gap: 0.03, step: 0.02, turn: 0.1 };

export const meets = (from: Port, to: Port): boolean =>
  Math.hypot(from.at.x - to.at.x, from.at.y - to.at.y) <= JOIN.gap && Math.abs(from.at.z - to.at.z) <= JOIN.step && Math.abs(turned(from.at.yaw - to.at.yaw)) <= JOIN.turn;

export const solidsOn = ({ item, kind, it }: Pick<Placed, 'item' | 'kind' | 'it'>, m?: unknown): Solid[] =>
  kind.solids(it, m).map((s) => ({ ...s, at: out(item.at, s.at) }));

/** An item of a kind that isn't known here is left out. */
export function layout(site: Site): Layout {
  const items = new Map<string, Placed>();
  for (const item of site.items) {
    const kind = kindOf(item.kind);
    if (!kind) continue;
    const it = made(kind, item);
    items.set(item.id, { item, kind, it, ports: (kind.ports?.(it) ?? []).map((p) => ({ ...p, at: out(item.at, p.at) })), solids: solidsOn({ item, kind, it }) });
  }
  const ends = [...items].flatMap(([item, { ports }]) => ports.map((port) => ({ item, port })));
  const next = new Map<string, Joint>(), taken = new Set<string>();
  for (const from of ends) {
    if (from.port.way !== 'out') continue;
    const to = ends.find((e) => e.port.way === 'in' && e.item !== from.item && !taken.has(end(e.item, e.port.id)) && meets(from.port, e.port));
    if (!to) continue;
    taken.add(end(to.item, to.port.id));
    next.set(end(from.item, from.port.id), { item: to.item, port: to.port.id });
  }
  return { site, items, next };
}

/** Items in the order they move on: what a conveyor leads into goes first, so that it has made room. People go last. */
export function runningOrder({ items, next }: Layout): string[] {
  const order: string[] = [], seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const p of items.get(id)!.ports) {
      const to = p.way === 'out' && next.get(end(id, p.id));
      if (to) visit(to.item);
    }
    order.push(id);
  };
  const people = [...items].filter(([, p]) => p.kind.group === 'people').map(([id]) => id);
  for (const id of items.keys()) if (!people.includes(id)) visit(id);
  return [...order, ...people];
}
