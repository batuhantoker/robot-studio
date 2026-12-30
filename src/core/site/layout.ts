/** A site worked out: every item with its kind, its shape and ports on the stage, and which conveyor leads into which. */
import { into, out, turned } from './frames';
import type { Kind, Made, Port, Solid } from './kind';
import { kindOf, made } from './kinds';
import { knowsGoods } from './loose/all';
import { knows } from './products/all';
import { overlap } from './solids';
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
  /** What a port that leads out leads into, by `end`, and what leads into one that leads in. */
  next: ReadonlyMap<string, Joint>;
  from: ReadonlyMap<string, Joint>;
}

export const end = (item: string, port: string): string => `${item}.${port}`;

/** A person, who walks round things and gets out of them; a truck has to have room. */
export const onFoot = ({ kind: { group, rounds } }: Placed): boolean => group === 'people' && !rounds;

/** How far two ends may be apart and still join: metres on the floor, metres in height, radians. */
export const JOIN = { gap: 0.002, step: 0.002, turn: 0.1 };

const apart = (from: Port, to: Port): number => Math.hypot(from.at.x - to.at.x, from.at.y - to.at.y);

export const meets = (from: Port, to: Port): boolean =>
  from.line === to.line && apart(from, to) <= JOIN.gap && Math.abs(from.at.z - to.at.z) <= JOIN.step && Math.abs(turned(from.at.yaw - to.at.yaw)) <= JOIN.turn;

export const solidsOn = ({ item, kind, it }: Pick<Placed, 'item' | 'kind' | 'it'>, m?: unknown): Solid[] =>
  kind.solids(it, m).map((s) => ({ ...s, at: out(item.at, s.at) }));

function placed(item: Item, kind: Kind, gaps?: readonly Solid[]): Placed {
  const it = made(kind, item, gaps);
  return { item, kind, it, ports: (kind.ports?.(it) ?? []).map((p) => ({ ...p, at: out(item.at, p.at) })), solids: solidsOn({ item, kind, it }) };
}

/** Items are replaced and never changed, so each has to be worked out only once. */
const known = new WeakMap<Item, Placed>();
function alone(item: Item, kind: Kind): Placed {
  const was = known.get(item) ?? placed(item, kind);
  known.set(item, was);
  return was;
}

/** More than a wall is thick (m). */
const PAST = 0.25;

/** What an item opens in walls, on the stage. It goes on past an end that is joined: a wall can stand right at a joint, and neither of the two goes through it alone. */
function openedBy({ item, kind, it, ports }: Placed, { next, from }: Pick<Layout, 'next' | 'from'>): Solid[] {
  const ends = ports.filter((p) => (p.way === 'out' ? next : from).has(end(item.id, p.id)));
  return (kind.opens?.(it) ?? []).map((s) => ends.reduce<Solid>((gap, p) => {
    const [l, w, h] = gap.size, { x, y } = into(gap.at, p.at);
    return Math.abs(Math.abs(x) - l / 2) > 0.01 || Math.abs(y) > w / 2 ? gap : { ...gap, at: { ...out(gap.at, { x: (Math.sign(x) * PAST) / 2, y: 0, yaw: 0 }), z: gap.at.z }, size: [l + PAST, w, h] };
  }, { ...s, at: out(item.at, s.at) }));
}

/** An item of a kind that isn't known here is left out. They are kept by id, so that the order a site has them in makes no difference. */
export function layout(site: Site): Layout {
  knows(site.products);
  knowsGoods(site.goods);
  const items = new Map<string, Placed>();
  for (const item of [...site.items].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const kind = kindOf(item.kind);
    if (kind) items.set(item.id, alone(item, kind));
  }
  const joined = joints(items), opened = [...items.values()].flatMap((p) => openedBy(p, joined));
  for (const [id, { item, kind, solids }] of items) {
    const gaps = kind.wall ? opened.filter((gap) => solids.some((s) => overlap(s, gap) > 0)) : [];
    if (gaps.length) items.set(id, placed(item, kind, gaps.map((s) => ({ ...s, at: into(item.at, s.at) }))));
  }
  return { site, items, ...joined };
}

/** Of several ends that could join, the two nearest to each other do. */
function joints(items: ReadonlyMap<string, Placed>): Pick<Layout, 'next' | 'from'> {
  const ends = [...items].flatMap(([item, { ports }]) => ports.map((port) => ({ item, port }))), ins = ends.filter((e) => e.port.way === 'in');
  const pairs = ends.filter((e) => e.port.way === 'out').flatMap((a) => ins.filter((b) => a.item !== b.item && meets(a.port, b.port)).map((b) => ({ a, b, gap: apart(a.port, b.port) })));
  const next = new Map<string, Joint>(), from = new Map<string, Joint>();
  for (const { a, b } of pairs.sort((p, q) => p.gap - q.gap)) {
    const leaves = end(a.item, a.port.id), enters = end(b.item, b.port.id);
    if (next.has(leaves) || from.has(enters)) continue;
    next.set(leaves, { item: b.item, port: b.port.id });
    from.set(enters, { item: a.item, port: a.port.id });
  }
  return { next, from };
}

/** Items in the order they move on: what a conveyor leads into goes first, so that it has made room. People go last, and else it is by id. */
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
