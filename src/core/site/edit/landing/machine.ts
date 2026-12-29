/** A machine without ends at the end of a line, with room for whoever works at it between the two; and what comes down that line to it. */
import { out } from '../../frames';
import { type GoodId, typeOf } from '../../goods';
import type { Kind, Solid } from '../../kind';
import { made } from '../../kinds';
import { type Layout, type Placed, end } from '../../layout';
import type { Settings, Site, Spot } from '../../types';
import { called, changed } from '../change';
import { PAST } from '../lines/joined';
import { type Robots, indoors, isClear, obstacles, onStage } from '../place';
import { type End, type Fit, standAt } from './ends';
import { boxOf } from './floor';

/** How far a machine steps back from a belt that is too wide for it to stand beside (m). */
const BACK = [0, 0.05, 0.1, 0.15, 0.2, 0.25];
/** Where nobody can take things or set them down, there is still a belt to come between (m). */
const BELT = 2;

/** Whether all of it is on a floor that may be turned. */
export const within = (floor: Solid, solids: readonly Solid[]): boolean => solids.every((s) => {
  const [x0, x1, y0, y1] = boxOf({ ...s, at: { ...s.at, x: s.at.x - floor.at.x, y: s.at.y - floor.at.y } }, -floor.at.yaw);
  return Math.max(-x0, x1) <= floor.size[0] / 2 && Math.max(-y0, y1) <= floor.size[1] / 2;
});

/** Its working place straight past the end, its door to the line: on the side away from the user if it is clear there, else on the other one. */
export function besideLine(layout: Layout, robots: Robots, kind: Kind, to: End, view: Spot, set: Settings): Fit | null {
  const it = made(kind, { set }), [own] = kind.stands?.(it) ?? [];
  if (!own || kind.ports) return null;
  const gap = PAST + (layout.items.get(to.id)?.kind.stands ? 0 : BELT), { x, y, yaw } = out(to.at, { x: to.way === 'out' ? gap : -gap, y: 0, yaw: 0 }), others = obstacles(layout, robots), hall = indoors(layout);
  const floor = hall && within(hall, layout.items.get(to.id)?.solids ?? []) ? hall : null;
  const sides = Math.cos(yaw - view.yaw) > -1e-6 ? [1, -1] : [-1, 1];
  const places = sides.flatMap((side) => BACK.map((back) => standAt(own, out({ x, y, yaw: yaw + (side * Math.PI) / 2 }, { x: back, y: 0, yaw: 0 }))));
  const clear = places.find((at) => {
    const solids = onStage(at, kind.solids(it));
    return isClear(solids, others) && (!floor || within(floor, solids));
  });
  return { at: clear ?? places[0], set };
}

/** Everything goods pass on their way to an item, over joints and in people's hands, and the item itself. */
export function upTo({ items, from }: Layout, id: string): Placed[] {
  const seen = new Set<string>(), people = [...items.values()].filter((p) => p.kind.group === 'people');
  const visit = (at: unknown): void => {
    const p = typeof at === 'string' && !seen.has(at) ? items.get(at) : undefined;
    if (!p) return;
    seen.add(p.item.id);
    for (const q of p.ports) if (q.way === 'in') visit(from.get(end(p.item.id, q.id))?.item);
    for (const { it: { set } } of people) {
      if (set.to === p.item.id) visit(set.at || set.from);
      if (set.at === p.item.id) visit(set.from);
    }
  };
  visit(id);
  return [...seen].flatMap((s) => items.get(s) ?? []);
}

/** Whether goods start there, and which. */
export const bringsOf = ({ kind, it, ports }: Placed): string | null =>
  kind.fields.what?.type === 'choice' && ports.length > 0 && ports.every((p) => p.way === 'out') ? String(it.set.what) : null;

export const few = new Intl.ListFormat('en', { type: 'conjunction' });
export const plural = (what: GoodId): string => typeOf(what).label.toLowerCase().replace(/(x|s|ch|sh)?$/, (end) => (end ? `${end}es` : 's'));

/** Where goods start that a machine at an item doesn't take, they become the first of `takes` that everything on the way can carry. What the user has chosen stays, unless they ask for it (`always`). */
export function supplied(layout: Layout, site: Site, id: string, takes: readonly GoodId[], always = false): { site: Site; note?: string } {
  const way = upTo(layout, id), starts = way.filter((p) => { const what = bringsOf(p); return what !== null && !takes.some((t) => t === what) && (always || !('what' in p.item.set)); });
  const what = takes.find((t) => way.every((p) => !p.kind.takes || p.kind.takes.includes(t)));
  if (!what || !starts.length) return { site };
  const names = few.format(starts.map((p) => called(p.item)));
  return { site: starts.reduce((s, p) => changed(s, p.item.id, { set: { what } }), site), note: `${names} now ${starts.length > 1 ? 'bring' : 'brings'} ${plural(what)}.` };
}
