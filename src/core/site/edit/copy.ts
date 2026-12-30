/** Things that are there already and need another place: copies of them, what is pasted, and what stands in the way. */
import { flat, into, out } from '../frames';
import type { Solid } from '../kind';
import { kindOf, made } from '../kinds';
import { type Layout, layout as laidOut } from '../layout';
import { productOf } from '../products/all';
import { PLACE } from '../robots/fields';
import { LIMITS } from '../saved';
import type { Item, Site, Spot } from '../types';
import { added, moved, placed, renamed } from './change';
import { alike, freeEnds } from './landing/ends';
import { around, boxOf } from './landing/floor';
import { isHall } from './landing/hall';
import { within } from './landing/machine';
import { atWall } from './landing/wall';
import { joined, lines } from './lines/joined';
import { FULL, GRID, type Robots, type Thing, WAY, freeSpot, indoors, isClear, obstacles, onGrid, onStage } from './place';

export interface Copies {
  site: Site;
  /** The new things and robots; none when there is no room for that many. */
  ids: string[];
}

/** By the id of what was copied its copy's. */
type Doubles = Copies & { now: ReadonlyMap<string, string> };

/** Where something goes that keeps its place among others. */
type Move = (at: Spot) => Spot;

/** Copies further away than this many are in a row beside what they are copied from. */
const ROW = 12;

const shifted = (x: number, y: number): Move => (at) => ({ ...at, x: at.x + x + 0, y: at.y + y + 0 });

/** New things like these. What they say about each other is true of the copies too; what they say about others stays only on the same stage. */
function doubles(site: Site, items: readonly Item[], move: Move, stays: boolean, lift = 0): Doubles {
  const now = new Map<string, string>();
  for (const { id, kind: name, at, set: { look: _, ...set }, path } of items) {
    const kind = kindOf(name), height = kind?.ports && lift ? made(kind, { set }).set.height : undefined;
    if (!kind || (kind.single && site.items.some((i) => i.kind === name))) continue;
    // Whatever lines build where it comes to, it goes on with what it was made for.
    const [next, copy] = added(site, kind, move(at), { ...('product' in kind.fields && { product: productOf(undefined).id }), ...set, ...(typeof height === 'number' && { height: height + lift }) }, path);
    now.set(id, copy);
    site = next;
  }
  const ids = [...now.values()], linked = (i: Item): Item => ({ ...i, set: renamed(kindOf(i.kind)!, i.set, (id) => now.get(id) ?? (stays ? id : undefined)) });
  return { site: { ...site, items: site.items.map((i) => (ids.includes(i.id) ? linked(i) : i)) }, ids, now };
}

/** The solids of some things and robots, as they stand. */
const solidsOf = (layout: Layout, robots: Robots, ids: readonly string[]): Solid[] => ids.flatMap((id) => layout.items.get(id)?.solids ?? robots.get(id)?.solids ?? []);

/** Things and robots as one that looks for a place, seen from a spot; `yaw` of the spot is 0. */
function together(layout: Layout, robots: Robots, ids: readonly string[], from: Spot): Thing {
  const stands = ids.flatMap((id) => { const p = layout.items.get(id); return p && p.kind.group !== 'belts' ? (p.kind.stands?.(p.it) ?? []).slice(0, 1).map((s) => out(p.item.at, s)) : []; });
  return { solids: solidsOf(layout, robots, ids).map((s) => ({ ...s, at: into(from, s.at) })), stands: stands.map((s) => into(from, s)) };
}

/** Behind what is copied, where its line goes on: joined to it there, as high as it is, if nothing stands there. */
function onward(layout: Layout, robots: Robots, items: readonly Item[]): Copies | null {
  const mine = new Set(items.map((i) => i.id)), all = lines(layout).map((l) => l.filter((id) => mine.has(id))).filter((l) => l.length > 0);
  if (all.length !== 1) return null;
  const [line] = all, fed = (id: string, port: string) => { const from = layout.from.get(`${id}.${port}`); return !!from && mine.has(from.item); };
  const start = line.flatMap((id) => layout.items.get(id)!.ports.filter((p) => p.way === 'in' && !fed(id, p.id)))[0];
  const [last] = [...line].reverse().flatMap((id) => freeEnds(layout, id).filter((e) => e.way === 'out' && e.port).slice(0, 1));
  if (!start || !last) return null;
  const copies = doubles(layout.site, items, (at) => { const to = out(last.at, into(start.at, at)); return { x: to.x + 0, y: to.y + 0, yaw: to.yaw + 0 }; }, true, last.at.z - start.at.z);
  const next = laidOut({ ...copies.site, items: copies.site.items.filter((i) => i.id === last.id || copies.ids.includes(i.id)) }), joint = next.next.get(`${last.id}.${last.port}`);
  const met = joint && next.items.get(joint.item)?.ports.find((p) => p.id === joint.port), opens = copies.ids.flatMap((id) => { const p = next.items.get(id); return p?.kind.opens ? onStage(p.item.at, p.kind.opens(p.it)) : []; });
  return met && alike(met.at, last.at) && isClear(solidsOf(next, new Map(), copies.ids), obstacles(layout, robots, opens)) ? copies : null;
}

/** Beside what is copied, in a row with it: things to store things in side by side, others with a way between them; else at the nearest free place. */
function beside(layout: Layout, robots: Robots, ids: readonly string[], first: Spot): Move {
  const solids = solidsOf(layout, robots, ids), others = obstacles(layout, robots), hall = indoors(layout);
  const [x0, x1, y0, y1] = around(solids.map((s) => boxOf(s, -first.yaw))), stored = ids.every((id) => layout.items.get(id)?.kind.group === 'storage');
  const step = (size: number) => (stored ? size : Math.ceil((size + WAY) / GRID - 1e-6) * GRID), wide = step(y1 - y0), deep = step(x1 - x0);
  const row = Array.from({ length: ROW }, (_, i) => i + 1).flatMap((n) => [[0, n * wide], [0, -n * wide]]), room = hall && within(hall, solids) ? hall : null;
  for (const [x, y] of solids.length ? [...row.slice(0, 2), [deep, 0], [-deep, 0], ...row.slice(2)] : []) {
    const by = out(flat(0, 0, first.yaw), flat(x, y)), move = shifted(by.x, by.y), there = solids.map((s) => ({ ...s, at: { ...s.at, ...move(s.at) } }));
    if (isClear(there, others) && (!room || within(room, there))) return move;
  }
  const from = flat(first.x, first.y), to = freeSpot(layout, robots, together(layout, robots, ids, from), from);
  return shifted(to.x - from.x, to.y - from.y);
}

const nextKey = (taken: readonly string[]): string => { for (let n = 2; ; n++) if (!taken.includes(`r${n}`)) return `r${n}`; };

/** Copies of things and robots: where their line goes on if they can join it there, else beside them. */
export function copied(layout: Layout, ids: readonly string[], robots: Robots): Copies {
  const { site } = layout, items = site.items.filter((i) => ids.includes(i.id) && layout.items.has(i.id) && !kindOf(i.kind)?.single);
  const there = site.robots ?? [], bots = there.filter((r) => ids.includes(r.key)).slice(0, LIMITS.robots - there.length), first = (items[0] ?? bots[0])?.at;
  if (!first || site.items.length + items.length > FULL) return { site, ids: [] };
  const joins = bots.length ? null : onward(layout, robots, items);
  if (joins) return joins;
  const move = beside(layout, robots, [...items.map((i) => i.id), ...bots.map((r) => r.key)], first), copies = doubles(site, items, move, true);
  const more = bots.reduce((all, r) => [...all, placed({ ...r, key: nextKey(all.map((o) => o.key)), at: move(r.at) }, renamed(PLACE, r.set ?? {}, (id) => copies.now.get(id) ?? id))], [...there]);
  return { site: { ...copies.site, ...(bots.length && { robots: more }) }, ids: [...copies.ids, ...more.slice(there.length).map((r) => r.key)] };
}

/** Things from here or another stage with their middle at a spot, or as near to it as there is room. */
export function pasted(layout: Layout, items: readonly Item[], at: Spot, robots: Robots = new Map()): Copies {
  const { site } = layout, some = items.filter((i, n) => { const kind = kindOf(i.kind); return kind && !(kind.single && [...site.items, ...items.slice(0, n)].some((o) => o.kind === i.kind)); });
  if (!some.length || site.items.length + some.length > FULL) return { site, ids: [] };
  const group = laidOut({ id: '', name: '', items: some }), ids = [...group.items.keys()], solids = solidsOf(group, robots, ids);
  const [x0, x1, y0, y1] = around(solids.map((s) => boxOf(s))), from = solids.length ? flat(onGrid((x0 + x1) / 2), onGrid((y0 + y1) / 2)) : flat(some[0].at.x, some[0].at.y);
  const here = flat(onGrid(at.x), onGrid(at.y)), hall = indoors(layout), thing = together(group, new Map(), ids, from);
  const there = thing.solids.map((s) => ({ ...s, at: { ...s.at, x: s.at.x + here.x, y: s.at.y + here.y } })), fits = isClear(there, obstacles(layout, robots)) && (!hall || within(hall, there));
  const to = fits ? here : freeSpot(layout, robots, thing, here);
  return doubles(site, some, shifted(to.x - from.x, to.y - from.y), false);
}

/** The site with a thing or a robot at the nearest place where it stands clear, and in the hall if there is one. What is joined to it comes along; what stands in a wall stays in it. */
export function freed(layout: Layout, id: string, robots: Robots): Site {
  const { site } = layout, thing = layout.items.get(id), at = thing?.item.at ?? robots.get(id)?.at;
  if (!at || (thing && isHall(thing.kind))) return site;
  const wall = thing && Object.values(thing.item.set).includes('wall') ? atWall(layout, robots, thing.kind, at, thing.item.set, [id]) : null;
  if (wall) return moved(site, { [id]: wall.at });
  const ids = thing ? [...joined(layout, [id])] : [id], from = flat(at.x, at.y), to = freeSpot(layout, robots, together(layout, robots, ids, from), from, new Set(ids), true), move = shifted(to.x - from.x, to.y - from.y);
  return moved(site, Object.fromEntries(ids.map((o) => { const was = o === id ? at : layout.items.get(o)!.item.at; return [o, o === id ? { ...to, yaw: at.yaw } : move(was)]; })));
}
