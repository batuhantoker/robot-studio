/** From the cells of a way to the line somebody would walk: straight where it can be, and round the corners. */
import { type Floor, LEAST, type Point, WISH, dear, pushAt, roomAt } from './floor';

/** Metres between two points of a line. */
export const PACE = 0.2;
/** How often the corners are rounded: more often makes the curves wider. */
const ROUNDS = 22;
/** The room that is enough in a curve (m). */
const TIGHT = 0.42;

export interface Ends {
  /** Which way they go already (on the stage), so that a new way goes on from it. */
  from?: number;
  /** Which way they face at the end, and for how many metres they come straight in. */
  to?: number;
  straight?: number;
}

/** What it costs to go straight from one point to another; Infinity where one can't, or once it is more than `most`. */
function straightOver(floor: Floor, [ax, ay]: Point, [bx, by]: Point, most = 1e9): number {
  const long = Math.hypot(bx - ax, by - ay), n = Math.ceil(long / PACE);
  let sum = 0;
  for (let i = 1; i <= n; i++) {
    const room = roomAt(floor, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n);
    if (room < LEAST && i < n) return Infinity;
    sum += (dear(room) * long) / n;
    if (sum > most) return Infinity;
  }
  return sum;
}

/** Only the corners that are needed: from each point on to the furthest one that is as well reached straight. */
export function pulled(floor: Floor, points: readonly Point[]): Point[] {
  const upTo = [0];
  for (let i = 1; i < points.length; i++) upTo.push(upTo[i - 1] + straightOver(floor, points[i - 1], points[i]));
  // A step that can't be had straight, as out of a tight spot, counts as it is.
  for (let i = 1; i < points.length; i++) if (!Number.isFinite(upTo[i])) upTo[i] = (Number.isFinite(upTo[i - 1]) ? upTo[i - 1] : 0) + PACE;
  const left = [points[0]];
  for (let i = 0; i < points.length - 1;) {
    let to = i + 1;
    for (let by = 2; i + by < points.length; by *= 2) if (straightOver(floor, points[i], points[i + by], upTo[i + by] - upTo[i] + 0.02) < Infinity) to = i + by;
    for (let by = to - i; by >= 1; by = by >> 1) while (to + by < points.length && straightOver(floor, points[i], points[to + by], upTo[to + by] - upTo[i] + 0.02) < Infinity) to += by;
    left.push(points[(i = to)]);
  }
  return left;
}

/** The same line with its points evenly apart. */
export function evenly(points: readonly Point[], apart = PACE): Point[] {
  const upTo = [0];
  for (let i = 1; i < points.length; i++) upTo.push(upTo[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const long = upTo[upTo.length - 1], n = Math.max(1, Math.round(long / apart)), even: Point[] = [points[0]];
  for (let k = 1, i = 1; k < n; k++) {
    const s = (long * k) / n;
    while (upTo[i] < s) i++;
    const t = (s - upTo[i - 1]) / (upTo[i] - upTo[i - 1]), [a, b] = [points[i - 1], points[i]];
    even.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return [...even, points[points.length - 1]];
}

const along = ([x, y]: Point, yaw: number, by: number): Point => [x + by * Math.cos(yaw), y + by * Math.sin(yaw)];

/** The line they walk by a way that was found; it may have several legs, each on from the end of the one before. */
export function lineOf(floor: Floor, legs: readonly (readonly Point[])[], { from, to, straight = 0 }: Ends = {}): Point[] {
  const corners = legs.flatMap((leg, i) => pulled(floor, leg).slice(i ? 1 : 0)), end = corners[corners.length - 1];
  // The first and the last step go straight, and all in between is rounded.
  const set = from === undefined ? 0 : 0.3, last = to === undefined ? 0 : straight;
  const first = set && roomAt(floor, ...along(corners[0], from!, set)) >= LEAST ? [corners[0], along(corners[0], from!, set)] : [corners[0]];
  const before = last && roomAt(floor, ...along(end, to!, -last)) >= LEAST ? [along(end, to!, -last), end] : [end];
  const line = evenly([...first, ...corners.slice(1, -1), ...before].filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6)).map(([x, y]): [number, number] => [x, y]);
  const lo = first.length > 1 ? Math.min(2, line.length - 1) : 1, hi = line.length - (before.length > 1 ? 2 : 1);
  const free = line.map(([x, y]) => roomAt(floor, x, y));
  for (let k = 0; k < ROUNDS; k++) {
    // At first they keep the room they like; in the end a wide curve is worth more.
    const wish = k < ROUNDS - 6 ? WISH : TIGHT;
    let [px, py] = line[lo - 1];
    for (let i = lo; i < hi; i++) {
      const [x, y] = line[i], [nx, ny] = line[i + 1], mx = (px + 2 * x + nx) / 4, my = (py + 2 * y + ny) / 4;
      [px, py] = [x, y];
      free[i] -= Math.hypot(mx - x, my - y);
      line[i] = [mx, my];
      if (free[i] >= wish) continue;
      free[i] = roomAt(floor, mx, my);
      if (free[i] >= wish) continue;
      const [ux, uy] = pushAt(floor, mx, my, wish), far = Math.hypot(ux, uy), by = Math.min(0.3 * far, 0.08) / (far || 1);
      line[i] = [mx + ux * by, my + uy * by];
      free[i] = roomAt(floor, ...line[i]);
    }
  }
  // Rounded corners may come too near to things again.
  for (let k = 0; k < 6; k++) for (let i = lo; i < hi; i++) {
    if (roomAt(floor, ...line[i]) >= LEAST) continue;
    const [x, y] = line[i], [ux, uy] = pushAt(floor, x, y, LEAST + 0.02);
    line[i] = [x + ux * 0.6, y + uy * 0.6];
  }
  return evenly(line);
}
