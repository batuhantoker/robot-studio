/** Things that stand in each other. */
import { freed } from '../edit/copy';
import { type Box, around, boxOf } from '../edit/landing/floor';
import { isHall } from '../edit/landing/hall';
import type { Robots } from '../edit/place';
import { into } from '../frames';
import type { Solid } from '../kind';
import { type Layout, type Placed, end, onFoot } from '../layout';
import { overlap } from '../solids';
import { type Problem, pair } from './problem';

/** So deep in each other two things may be drawn (m). */
const DEEP = 0.02;

/** How far a drum stands in another solid, by its round side. */
function roundly(drum: Solid, { shape, at, size }: Solid): number {
  const p = into(at, drum.at), r = drum.size[0] / 2;
  if (shape === 'drum') return r + size[0] / 2 - Math.hypot(p.x, p.y);
  const [x, y] = [Math.abs(p.x) - size[0] / 2, Math.abs(p.y) - size[1] / 2];
  return x <= 0 && y <= 0 ? Infinity : r - Math.hypot(Math.max(x, 0), Math.max(y, 0));
}

export function depth(a: Solid, b: Solid): number {
  const square = overlap(a, b);
  if (square <= DEEP) return square;
  return Math.min(square, a.shape === 'drum' ? roundly(a, b) : Infinity, b.shape === 'drum' ? roundly(b, a) : Infinity);
}

interface Bulk {
  solids: readonly Solid[];
  box: Box;
}

const known = new WeakMap<Placed, Bulk>();

/** What of a thing others can't stand in, and the floor it takes. */
function bulkOf(p: Placed): Bulk {
  const there = known.get(p);
  if (there) return there;
  const solids = p.solids.filter((s) => !s.mark), bulk = { solids, box: around(solids.map((s) => boxOf(s))) };
  known.set(p, bulk);
  return bulk;
}

const bulks = ({ items }: Layout): (Bulk & { p: Placed })[] => [...items.values()].filter((p) => !onFoot(p)).map((p) => ({ p, ...bulkOf(p) })).filter((b) => b.solids.length);

const apart = ([a0, a1, b0, b1]: Box, [c0, c1, d0, d1]: Box): boolean => a1 - DEEP <= c0 || c1 - DEEP <= a0 || b1 - DEEP <= d0 || d1 - DEEP <= b0;
const isIn = (a: Bulk, b: Bulk): boolean => !apart(a.box, b.box) && a.solids.some((s) => b.solids.some((t) => depth(s, t) > DEEP));

const isJoined = ({ next, from }: Layout, { item, ports }: Placed, other: string): boolean =>
  ports.some((p) => next.get(end(item.id, p.id))?.item === other || from.get(end(item.id, p.id))?.item === other);

/** Every two that do. People walk round things, joined ends reach into each other, and a wall is open where something goes through it. The one that was moved `last` is named first. */
export function overlaps(layout: Layout, robots: Robots, last: readonly string[]): Problem[] {
  const all = bulks(layout), found: Problem[] = [];
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    if (!isIn(a, b) || isJoined(layout, a.p, b.p.item.id)) return;
    const [one, other] = [a.p, b.p].sort((p, q) => Number(isHall(p.kind)) - Number(isHall(q.kind)) || Number(last.includes(q.item.id)) - Number(last.includes(p.item.id)));
    const [id, by] = [one.item.id, other.item.id], hall = isHall(other.kind);
    found.push({
      id: pair('in', id, by), level: 'wrong', words: hall ? [{ id }, ' stands in the wall.'] : [{ id }, ' stands in ', { id: by }, '.'],
      label: 'Move it out', tries: (hall ? [id] : [id, by]).map((o) => () => freed(layout, o, robots)),
    });
  }));
  return found;
}

/** Robots that stand in a thing or in each other, in pairs. It isn't told as a problem, as what they really touch shows on the stage. */
export function clashes(layout: Layout, robots: Robots): string[] {
  const things = bulks(layout).map((b) => ({ ...b, id: b.p.item.id })), all = [...robots].filter(([, r]) => r.solids.length).map(([id, { solids }]) => ({ id, solids, box: around(solids.map((s) => boxOf(s))) }));
  return all.flatMap((r, i) => [...things, ...all.slice(i + 1)].filter((o) => isIn(r, o)).map((o) => pair('in', r.id, o.id)));
}
