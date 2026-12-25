/** What a ready-made stage is written down with: things one by one, and conveyors one behind the other. */
import { into as inside, out } from '../frames';
import { kindOf, made } from '../kinds';
import type { Item, Path, Settings, Spot } from '../types';

export interface Ready {
  id: string;
  name: string;
  items: readonly Item[];
  /** Where the robots that are there go, in turn. */
  places: readonly Spot[];
}

export const spot = (x: number, y: number, degrees = 0): Spot => ({ x, y, yaw: (degrees * Math.PI) / 180 });

export const thing = (id: string, x: number, y: number, degrees = 0, set: Settings = {}, path?: Path): Item =>
  ({ id, kind: id.slice(0, id.lastIndexOf('-')), at: spot(x, y, degrees), set, ...(path && { path }) });

/** Where goods cross the edge of an item, on the stage. */
function crossing(item: Item, id: string): Spot {
  const kind = kindOf(item.kind)!, { x, y, yaw } = kind.ports!(made(kind, item)).find((p) => p.id === id)!.at;
  return out(item.at, { x, y, yaw });
}

/** The same for one of these. */
export const port = (items: readonly Item[], of: string, id: string): Spot => crossing(items.find((i) => i.id === of)!, id);

const HERE: Spot = { x: 0, y: 0, yaw: 0 };
type Link = readonly [id: string, set?: Settings, leave?: string];

/** Conveyors one behind the other from a spot on, which the first one's way in is at, or its way out when it has no other. */
export function line(from: Spot, ...links: readonly Link[]): Item[] {
  const items: Item[] = [];
  let at = from;
  for (const [id, set = {}, leave = 'out'] of links) {
    const item = thing(id, 0, 0, 0, set), enter = kindOf(item.kind)!.ports!(made(kindOf(item.kind)!, item)).some((p) => p.id === 'in') ? 'in' : 'out';
    const placed = { ...item, at: out(at, inside(crossing(item, enter), HERE)) };
    items.push(placed);
    if (kindOf(item.kind)!.ports!(made(kindOf(item.kind)!, item)).some((p) => p.id === leave)) at = crossing(placed, leave);
  }
  return items;
}

/** The same, but the last one's way out is at the spot. */
export function into(to: Spot, ...links: readonly Link[]): Item[] {
  const there = line(HERE, ...links), from = out(to, inside(crossing(there.at(-1)!, 'out'), HERE));
  return there.map((i) => ({ ...i, at: out(from, i.at) }));
}
