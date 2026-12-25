/** Corners of fences, rails, lines on the floor and rounds: dragged, added and taken away. `i` is a corner's place in the path the layout has, `it.path`. */
import { flat, into, out } from '../../frames';
import type { Layout, Placed } from '../../layout';
import { LIMITS } from '../../saved';
import type { Path, Site } from '../../types';
import { changed } from '../change';
import { type Dragged, type Hold, type Reach, type Stretch, heldAt, staysFor } from '../snap/catches';
import { neat, stepOf } from '../snap/grid';
import { type Point, along, apart, gridIn, squared, wayOf } from '../snap/square';
import { inWalls } from '../walls/held';

/** Corners nearer to each other than this count as one, and the last two stay further apart than that (m). */
const ONE = 0.1, LEAST = 0.2;
/** A guide goes on this far past a side (m). */
const PAST = 0.4;

/** A round ends where it starts: that corner is in its path twice. */
const isClosed = (path: Path): boolean => path.length > 3 && apart(path[0], path[path.length - 1]) < ONE;

/** Its corners, each once, and back to a path. */
const once = (path: Path): Path => (isClosed(path) ? path.slice(0, -1) : path);
const again = (corners: Path, closed: boolean): Path => (closed && corners.length > 2 ? [...corners, corners[0]] : corners);

function drawn(layout: Layout, id: string, path: Path): Site {
  const was = layout.items.get(id)!.it.path;
  return path.length === was.length && path.every((p, i) => apart(p, was[i]) < 1e-9) ? layout.site : inWalls(layout, changed(layout.site, id, { path }), id);
}

/** Take a corner away. Two always stay, and a round stays closed while it has three. */
export function cornerGone(layout: Layout, id: string, i: number): Site {
  const path = layout.items.get(id)?.it.path ?? [], corners = once(path);
  return corners.length < 3 || !path[i] ? layout.site : drawn(layout, id, again(corners.filter((_, k) => k !== i % corners.length), isClosed(path)));
}

/** A corner in the side that follows this one, at a place on the stage. */
export function cornerAdded(layout: Layout, id: string, after: number, at: { x: number; y: number }): Site {
  const p = layout.items.get(id), path = p?.it.path ?? [];
  if (!p || !path[after] || !path[after + 1] || path.length >= LIMITS.corners || !Number.isFinite(at.x + at.y)) return layout.site;
  const { x, y } = into(p.item.at, flat(at.x, at.y));
  return drawn(layout, id, [...path.slice(0, after + 1), [neat(x), neat(y)], ...path.slice(after + 1)]);
}

/** The free ends a corner can go to, in its own frame: of others of its kind, a fence's and a rail's alike, and the other end of its own that closes the round. */
function endsFor({ items }: Layout, own: Placed, corners: Path, k: number): { at: Point; with: string }[] {
  const last = corners.length - 1, back = !isClosed(own.it.path) && last > 2 && (k === 0 || k === last) ? [{ at: corners[last - k], with: own.item.id }] : [];
  return [...back, ...[...items].flatMap(([id, { item, kind, it: { path } }]) => {
    const alike = kind.path && kind.group !== 'people' && (kind === own.kind || (kind.wall && own.kind.wall));
    return id === own.item.id || !alike || isClosed(path) ? [] : [path[0], path[path.length - 1]].map(([x, y]) => {
      const p = into(own.item.at, out(item.at, flat(x, y)));
      return { at: [neat(p.x), neat(p.y)] as const, with: id };
    });
  })];
}

/**
 * A corner dragged to a place on the stage. It goes to another end, or to where its sides are square, or on the grid. Dropped on
 * its neighbour it is gone, and an end that is dropped on the other one closes the round. `was` is what it held on to a moment ago.
 */
export function cornerTo(layout: Layout, id: string, i: number, to: { x: number; y: number }, reach: Reach, was?: Hold | null): Dragged {
  const p = layout.items.get(id), path = p?.it.path ?? [], from = path[i], still = { site: layout.site, hold: null };
  if (!p || !from || !Number.isFinite(to.x + to.y)) return still;
  const { at } = p.item, { x, y } = into(at, flat(to.x, to.y)), here: Point = [x, y], step = stepOf(reach);
  if (Math.max(Math.abs(x - from[0]), Math.abs(y - from[1])) < step / 2) return still;

  const corners = once(path), many = corners.length, k = i % many, closed = isClosed(path);
  const neighbours = [k - 1, k + 1].flatMap((n) => (closed ? [corners[(n + many) % many]] : corners[n] ? [corners[n]] : []));
  const onStage = ([u, v]: Point): [number, number] => { const q = out(at, flat(u, v)); return [neat(q.x), neat(q.y)]; };
  const joins = (c: Point, other: string): Hold => { const [u, v] = onStage(c); return { by: 'end', at: { x: u, y: v, z: 0, yaw: 0 }, with: other }; };
  // From past the neighbour, so that it is the same line wherever along it the corner is.
  const starts = (c: Point, way: Point) => onStage(along(c, way, -PAST)), stays = staysFor(reach);
  const far = (c: Point) => { const [u, v] = onStage(c); return apart(c, here) - (heldAt(was, { x: u, y: v }) ? stays : 0); };
  const side = (c: Point, way: Point) => (was?.by === 'edge' && was.lines.some((l) => apart(l.from, starts(c, way)) < 1e-6) ? stays : 0);

  const [end] = (reach.ends > 0 ? endsFor(layout, p, corners, k) : []).map((e) => ({ ...e, far: far(e.at) })).filter((e) => e.far <= reach.ends / 2).sort((a, b) => a.far - b.far);
  const onGrid = gridIn(at, step), square = !end && reach.edges > 0 ? squared(here, neighbours, reach.edges, onGrid, side) : null, place = end?.at ?? square?.at ?? onGrid(here);
  const on = neighbours.find((c) => far(c) < Math.max(reach.edges, ONE) || apart(place, c) < ONE);
  if (on && many > 2) return { site: cornerGone(layout, id, k), hold: joins(on, id) };

  const now = on ? along(on, wayOf(on, apart(here, on) > 1e-6 ? here : from), LEAST) : place, site = drawn(layout, id, again(corners.map((c, j) => (j === k ? now : c)), closed));
  if (on) return { site, hold: null };
  const lines = (square?.sides ?? []).map((c): Stretch => { const way = wayOf(c, now); return { from: starts(c, way), to: onStage(along(now, way, PAST)) }; });
  return { site, hold: end ? joins(end.at, end.with) : lines.length ? { by: 'edge', lines } : null };
}
