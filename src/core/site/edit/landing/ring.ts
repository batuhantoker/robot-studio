/** A new fence, closed round what is selected, or round an arm that has none yet, and round whatever it would cut through. */
import { overlaps } from '../../check/overlaps';
import { about } from '../../check/problem';
import { flat, into, out } from '../../frames';
import type { Kind, Solid } from '../../kind';
import { type Layout, type Placed, layout as laidOut } from '../../layout';
import type { Settings, Site, Spot } from '../../types';
import { added } from '../change';
import { GRID, type Robots, indoors } from '../place';
import { type Box, around, boxOf, grown } from './floor';
import { isHall } from './hall';

/** Kept free inside it beside what stands there, and beyond what an arm reaches (m). */
const SPARE = 0.5, BEYOND = 0.2;
/** What it grows round, its openings and a hall's walls are this far from its corners and sides, everything else at least so far (m). */
const AIR = 0.3, NEAR = 0.1;
/** No side is longer (m). */
const MOST = 16;

interface Thing {
  id: string;
  box: Box;
  /** The way it carries parts through, if that is straight along the ring's sides. */
  way?: 'x' | 'y';
}

const wayOf = ({ ports }: Placed, yaw: number): Thing['way'] => {
  const all = (off: (angle: number) => number) => ports.length > 1 && ports.every(({ at }) => Math.abs(off(at.yaw - yaw)) < 0.02);
  return all(Math.sin) ? 'x' : all(Math.cos) ? 'y' : undefined;
};

/** Two sides across from each other, moved behind what comes nearer to them than `near`. */
const behind = (low: number, high: number, from: number, to: number, near: number): [number, number] =>
  [from < low + near ? Math.min(low, from - AIR) : low, to > high - near ? Math.max(high, to + AIR) : high];

/** The ring, with every side that this would stand in moved behind it. What carries parts goes through the sides across its way. */
function clearOf(ring: Box, { box, way }: Thing): Box {
  const [x0, x1, y0, y1] = ring, [a0, a1, b0, b1] = box, near = way ? AIR : NEAR;
  const apart = a1 < x0 - NEAR || a0 > x1 + NEAR || b1 < y0 - NEAR || b0 > y1 + NEAR, inside = a0 > x0 + NEAR && a1 < x1 - NEAR && b0 > y0 + NEAR && b1 < y1 - NEAR;
  if (apart || inside) return ring;
  return [...(way === 'x' ? [x0, x1] as const : behind(x0, x1, a0, a1, near)), ...(way === 'y' ? [y0, y1] as const : behind(y0, y1, b0, b1, near))];
}

/** Null when there is nothing to go round, or no room for that. */
export function ringRound(layout: Layout, robots: Robots, kind: Kind, view: Spot, picked: readonly string[], set: Settings): { site: Site; id: string } | null {
  const seen = (solids: readonly Solid[]): Box => around(solids.map((s) => boxOf(s, -view.yaw))), here = (at: Spot) => into(flat(0, 0, view.yaw), at);
  const things = [...layout.items].flatMap(([id, p]): Thing[] => {
    const solids = p.kind.group === 'people' || isHall(p.kind) ? [] : p.solids.filter((s) => !s.mark);
    return solids.length ? [{ id, box: seen(solids), way: wayOf(p, view.yaw) }] : [];
  });
  const fences = things.filter((t) => { const k = layout.items.get(t.id)!.kind; return k.wall && k.path; });
  const stands = [...robots].map(([id, { at, solids, reach = 0 }]) => {
    const { x, y } = here(at), foot = solids.length ? seen(solids) : ([x, x, y, y] as const), inside = fences.some(({ box: [a, b, c, d] }) => x > a && x < b && y > c && y < d);
    return { id, box: foot, reach, free: reach > 0 && !inside, far: Math.hypot(at.x - view.x, at.y - view.y), room: around([grown(foot, SPARE), grown([x, x, y, y], reach && reach + BEYOND)]) };
  });
  const [arm] = stands.filter((r) => r.free).sort((a, b) => a.far - b.far), named = [...things.filter((t) => !fences.includes(t)).map((t) => ({ ...t, room: grown(t.box, SPARE) })), ...stands].filter((t) => picked.includes(t.id));
  const inner = named.length ? named : arm && !picked.length ? [arm] : [], floor = indoors(layout), walls = floor && grown(boxOf(floor, -view.yaw), -AIR);
  if (!inner.length) return null;
  const ends = ([x0, x1, y0, y1]: Box): Box => {
    const [a, b, c, d] = walls ? [Math.max(x0, walls[0]), Math.min(x1, walls[1]), Math.max(y0, walls[2]), Math.min(y1, walls[3])] : [x0, x1, y0, y1];
    return [Math.ceil(a / GRID - 1e-6) * GRID, Math.floor(b / GRID + 1e-6) * GRID, Math.ceil(c / GRID - 1e-6) * GRID, Math.floor(d / GRID + 1e-6) * GRID];
  };
  let ring = ends(around(inner.map((t) => t.room)));
  for (let was = ''; was !== ring.join() && ring[1] - ring[0] <= MOST && ring[3] - ring[2] <= MOST;) {
    was = ring.join();
    ring = ends([...things, ...stands].reduce(clearOf, ring));
  }
  const [l, w] = [ring[1] - ring[0], ring[3] - ring[2]].map((v) => v / 2);
  if (2 * Math.max(l, w) > MOST || Math.min(l, w) < SPARE) return null;
  const at = { ...out(flat(0, 0, view.yaw), flat((ring[0] + ring[1]) / 2, (ring[2] + ring[3]) / 2)), yaw: view.yaw };
  const [site, id] = added(layout.site, kind, at, set, [[-l, -w], [l, -w], [l, w], [-l, w], [-l, -w]]);
  return overlaps(laidOut(site), robots, [id]).some((p) => about(p).includes(id)) ? null : { site, id };
}
