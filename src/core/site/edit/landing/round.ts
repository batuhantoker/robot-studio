/** A round for somebody who walked where they liked until now: about where they are, each corner on free floor. They find their way from one to the next. */
import { flat, into, out } from '../../frames';
import type { Layout } from '../../layout';
import { isInside, waysIn } from '../../people/walk/cells';
import { type Point, floorOf, roomAt } from '../../people/ways/floor';
import { search } from '../../people/ways/search';
import { covers } from '../../solids';
import type { Path, Spot } from '../../types';
import { indoors, onGrid } from '../place';
import { neat } from '../snap/grid';

/** As it is where nothing is in the way (m). */
const ROUND: readonly Point[] = [[0, 0], [4, 0], [4, 3], [0, 3]];
/** The room round a corner, how far it is from robots and from light curtains, how far it may be from where it would be best, and two of them from each other (m). */
const ROOM = 0.45, ARM = 1.6, LIGHT = 0.4, FAR = 3, APART = 1.5;

/** The nearest free floor, on the grid. */
function nearest(x: number, y: number, isFree: (x: number, y: number) => boolean): Point | null {
  for (let r = 0; r <= FAR; r += 0.2) for (let k = 0, n = Math.max(1, Math.round(r * 20)); k < n; k++) {
    const u = onGrid(x + r * Math.cos((2 * Math.PI * k) / n)), v = onGrid(y + r * Math.sin((2 * Math.PI * k) / n));
    if (isFree(u, v)) return [u, v];
  }
  return null;
}

/** In the frame of `at`, where they started, as they go on from where they are; null where there is hardly any room. */
export function roundFrom(layout: Layout, from: Spot, at: Spot): Path | null {
  const floor = floorOf(layout), hall = indoors(layout), { robots = [] } = layout.site, room = hall && covers(hall, from.x, from.y) ? hall : null, lights = waysIn(layout);
  const isLit = (x: number, y: number, more = 0) => lights.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + more);
  const isOpen = (x: number, y: number) => (!room || covers(room, x, y)) && roomAt(floor, x, y) >= ROOM && robots.every(({ at }) => Math.hypot(at.x - x, at.y - y) > ARM) && !isLit(x, y, LIGHT) && !isInside(layout, flat(x, y));
  const leads = (a: Point, [x, y]: Point) => { const way = search(floor, a, [{ x, y }]); return !!way && !way.points.some((p) => isLit(...p)); };
  let best = null as { path: Path; far: number } | null;
  for (const quarter of [0, 1, 2, 3]) {
    const path: Point[] = [], turned = { ...from, yaw: (quarter * Math.PI) / 2 };
    let far = 0;
    for (const [i, j] of ROUND) {
      const { x, y } = out(turned, flat(i, j)), corner = nearest(x, y, (u, v) => isOpen(u, v) && path.every(([a, b]) => Math.hypot(a - u, b - v) > APART));
      if (!corner || !leads(path[path.length - 1] ?? [from.x, from.y], corner)) far += 2 * FAR;
      else [far] = [far + Math.hypot(corner[0] - x, corner[1] - y), path.push(corner)];
    }
    if (path.length > 2 && !leads(path[path.length - 1], path[0])) far += FAR;
    if (path.length > 1 && (!best || far < best.far)) best = { path, far };
  }
  return best && best.path.map(([x, y]) => { const p = into(at, flat(x, y)); return [neat(p.x), neat(p.y)]; });
}
