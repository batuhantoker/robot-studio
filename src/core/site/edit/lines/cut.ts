/** Something let go on a belt goes into its line: the belt is cut round it, and makes room for it where it is too short. */
import { flat, into, out } from '../../frames';
import type { Kind } from '../../kind';
import { kindOf, made } from '../../kinds';
import { type Layout, type Placed, end } from '../../layout';
import type { Pose, Settings, Site, Spot } from '../../types';
import { added, changed, moved } from '../change';
import { EXACT, handedOn, standAt, through } from '../landing/ends';
import { FULL, GRID } from '../place';
import { joined } from './joined';

/** What is left of a belt is at least this long (m), and what is let go so far beside one was still meant for it (m). */
const LEFT = 0.5, BESIDE = 0.1;

type Through = NonNullable<ReturnType<typeof through>>;

const throughOf = (kind: Kind, set: Settings): Through | null => through(kind.ports?.(made(kind, { set })) ?? []);
const isLong = (kind: Kind): boolean => kind.fields.length?.type === 'number';

/** The belt under a spot, and how far along it that is. */
function under({ items }: Layout, at: Spot): { belt: Placed; way: Through; along: number } | null {
  const all = [...items.values()].flatMap((belt) => {
    const way = isLong(belt.kind) && through(belt.ports), p = way && into(way.in.at, at);
    return way && p && p.x >= 0 && p.x <= way.long && Math.abs(p.y) <= way.in.width / 2 + BESIDE ? [{ belt, way, along: p.x, aside: Math.abs(p.y) }] : [];
  });
  return all.sort((a, b) => a.aside - b.aside)[0] ?? null;
}

/** Whether someone takes things from an item, or brings them to it. */
const serves = ({ items }: Layout, stop: 'from' | 'to', id: string): boolean => [...items.values()].some((p) => p.kind.fields[stop]?.type === 'item' && p.it.set[stop] === id);

/** What is joined to one end of a belt, and moves when the line gets longer there: the end with less behind it, best without anyone at work there. Null when both ends are one line. */
function yields(layout: Layout, belt: Placed): { ids: string[]; before: boolean } | null {
  const { id } = belt.item, sides = belt.ports.map((p) => {
    const next = (p.way === 'out' ? layout.next : layout.from).get(end(id, p.id)), without = { ...layout, items: new Map([...layout.items].filter(([o]) => o !== id)) };
    const ids = next ? [...joined(without, [next.item])] : [], worked = serves(layout, p.way === 'out' ? 'from' : 'to', id) || ids.some((o) => serves(layout, 'from', o) || serves(layout, 'to', o));
    return { ids, before: p.way === 'in', cost: ids.length + (worked ? FULL : 0) + (p.way === 'in' ? 0.5 : 0) };
  });
  const [least, other] = sides.sort((a, b) => a.cost - b.cost);
  return least && !least.ids.some((o) => other?.ids.includes(o)) ? least : null;
}

/** How much of the belt is left before it and after it; null when there is no room for it as the line stands. */
function shares(layout: Layout, belt: Placed, room: number, before: number, two: boolean): [number, number] | null {
  if (two && room >= 2 * LEFT) { const first = Math.min(Math.max(before, LEFT), room - LEFT); return [first, room - first]; }
  if (room < LEFT) return null;
  // Whoever takes parts at its end, or brings them to its start, still finds a belt there.
  const last = serves(layout, 'from', belt.item.id) || (!serves(layout, 'to', belt.item.id) && before < room / 2);
  return last ? [0, room] : [room, 0];
}

/** The site with a new item in the line of the belt at `at`, and its id; null where there is no belt, or it doesn't fit in. */
export function cutIn(layout: Layout, kind: Kind, at: Spot, wanted: Settings = {}): { site: Site; id: string } | null {
  const on = isLong(kind) || !throughOf(kind, wanted) ? null : under(layout, at);
  if (!on) return null;
  const { belt, way, along } = on, { site } = layout, { speed } = belt.it.set, set = { ...handedOn(kind, { at: way.in.at, like: { width: way.in.width, ...(typeof speed === 'number' && { speed }) } }), ...wanted };
  const own = throughOf(kind, set), two = site.items.length + 2 <= FULL;
  if (!own || own.in.cars || Math.abs(own.in.at.z - way.in.at.z) > EXACT) return null;
  const room = way.long - own.long, fits = shares(layout, belt, room, Math.round((along - into(own.in.at, flat()).x) / GRID) * GRID, two), side = fits || !two ? null : yields(layout, belt);
  if (!fits && !side) return null;
  const [before, after] = fits ?? [LEFT, LEFT], more = before + after - room, first = side?.before ? -more : 0;
  const pose = (x: number): Pose => ({ ...out(way.in.at, { x, y: 0, yaw: 0 }), z: way.in.at.z }), holds = belt.kind.fields.hold?.type === 'switch' && belt.it.set.hold === true;
  /** What is left of the belt, from so far along it. */
  const piece = (from: number, length: number, last: boolean) => {
    const all = { ...belt.item.set, length, ...(holds && { hold: last }) };
    return { at: standAt(throughOf(belt.kind, all)?.in.at ?? flat(), pose(from)), set: all };
  };
  // The line behind it moves on, or what is before it moves back.
  let now = more > EXACT && side ? moved(site, Object.fromEntries(side.ids.flatMap((o) => {
    const p = layout.items.get(o)?.item.at, by = side.before ? -more : more;
    return p ? [[o, { ...p, x: p.x + by * Math.cos(way.in.at.yaw), y: p.y + by * Math.sin(way.in.at.yaw) }]] : [];
  }))) : site;
  now = changed(now, belt.item.id, before ? piece(first, before, false) : piece(first + own.long, after, true));
  const [withIt, id] = added(now, kind, standAt(own.in.at, pose(first + before)), set);
  if (!before || !after) return { site: withIt, id };
  const half = piece(first + before + own.long, after, true), [cut, second] = added(withIt, belt.kind, half.at, half.set), takes = (i: Site['items'][number]) => kindOf(i.kind)?.fields.from?.type === 'item' && i.set.from === belt.item.id;
  return { site: { ...cut, items: cut.items.map((i) => (takes(i) ? { ...i, set: { ...i.set, from: second } } : i)) }, id };
}
