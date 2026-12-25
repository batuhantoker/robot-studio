/** Moving what is on the stage over its floor: dragged, or by the arrow keys. */
import { type Layout, end } from '../../layout';
import type { Site } from '../../types';
import { joined } from '../lines/joined';
import { GRID } from '../place';
import { type Dragged, type Hold, type Reach, type Robots, heldAt, staysFor } from '../snap/catches';
import { atEdges } from '../snap/edges';
import { type Ends, atEnds, endsOf, tears } from '../snap/ends';
import { feetOf, footOn, round } from '../snap/foot';
import { type Move, carry, shift, stepOf, stopped } from '../snap/grid';
import { withWalls } from '../walls/held';
import { atWalls } from '../walls/openings';
import { carried, heldOf, joinedBy, settled } from './together';

/** What is joined is pulled this far before it leaves its line, and is back in it so near to its place at least (m). */
const LEAVES = 0.2, BACK = 0.05;
/** So far off its direction an end still turns to another (rad). */
const TURN = (35 * Math.PI) / 180;

type Pull = Readonly<{ x: number; y: number }>;

/** The joint that still holds what is pulled so far. Once it has left its line it has to come back a little further. */
function heldBy({ own, held }: Ends, { x, y }: Pull, was: Hold | null | undefined, stays: number): Hold | null {
  const first = own.find((e) => held.has(end(e.item, e.port.id)));
  if (!first) return null;
  const { at } = first.port, left = was !== undefined && !heldAt(was, at);
  return Math.hypot(x, y) < (left ? Math.max(LEAVES - stays, BACK) : LEAVES) ? { by: 'end', at, with: held.get(end(first.item, first.port.id))!.item } : null;
}

/** What edges can line up with: all that is left where it is, but no people, who walk. */
const others = ({ items }: Layout, robots: Robots, own: ReadonlySet<string>) => [
  ...[...items].flatMap(([id, p]) => (own.has(id) || p.kind.group === 'people' ? [] : feetOf(p))),
  ...[...robots].flatMap(([key, robot]) => (own.has(key) ? [] : footOn(robot) ?? [])),
];

/** A hall has everything within it, so it would line up with all of it. */
const isHall = ({ items }: Layout, id: string): boolean => { const kind = items.get(id)?.kind; return !!kind?.wall && !kind.path; };

/** Steps on the grid round a place, the shortest first. */
const STEPS = [-GRID, 0, GRID].flatMap((x) => [-GRID, 0, GRID].map((y) => [x, y] as const)).sort(([a, b], [c, d]) => Math.abs(a) + Math.abs(b) - Math.abs(c) - Math.abs(d));

/** Moved so far, or where it would then take the place of a joint of others to the next place on the grid beside it. */
function beside(ends: Ends, x: number, y: number): Move {
  const [i, j] = STEPS.find(([a, b]) => !tears(ends, shift(x + a, y + b))) ?? STEPS[0];
  return shift(x + i, y + j);
}

/**
 * Items and robots, taken hold of where `layout` has them and pulled `by` over the floor (m). Always from the layout the drag began
 * with: then the same place under the pointer gives the same site, whatever way it came there. Only what it held on to a moment
 * ago, `was`, is let go a little later than it would catch. The first of them stands on the grid, and the rest goes along.
 */
export function dragged(layout: Layout, ids: readonly string[], by: Pull, reach: Reach, robots: Robots, was?: Hold | null): Dragged {
  const { site, items } = layout, held = heldOf(layout, withWalls(layout, ids), robots), [lead] = held, step = stepOf(reach);
  if (!lead || !Number.isFinite(by.x + by.y)) return { site, hold: null };
  const own = new Set(held.map((h) => h.id)), ends = endsOf(layout, own), stays = staysFor(reach), still = heldBy(ends, by, was, stays);
  if (still || (!ends.held.size && Math.max(Math.abs(by.x), Math.abs(by.y)) < step / 2)) return { site, hold: still };

  const pull = shift(by.x, by.y), joint = reach.ends > 0 && atEnds(layout, own, ends, pull, { gap: reach.ends, turn: TURN, step: Infinity, round: held.length === 1, was, stays });
  if (joint) return joinedBy(layout, held, ends, joint);

  const thing = held.length === 1 && items.get(lead.id), stood = was?.by === 'wall' && was.at ? { at: was.at, stays } : undefined;
  const wall = thing && (reach.ends || reach.edges) ? atWalls(layout, thing, pull(lead.at), undefined, stood) : null;
  if (wall) return { site: carried(layout, held, carry(lead.at, wall.at)), hold: { by: 'wall', ...wall } };

  const foot = reach.edges > 0 && !held.some((h) => isHall(layout, h.id)) && round(lead.at.yaw, held.flatMap((h) => h.feet));
  const edge = foot ? atEdges(foot, lead.at, by, others(layout, robots, own), { reach: reach.edges, step, was, stays, bars: (x, y) => tears(ends, shift(x, y)) }) : null;
  if (edge) return settled(layout, held, ends, shift(edge.x, edge.y), edge.hold);
  return settled(layout, held, ends, beside(ends, stopped(lead.at.x, by.x, step) - lead.at.x, stopped(lead.at.y, by.y, step) - lead.at.y));
}

/** By the arrow keys: moved exactly so far. What is joined stays where it is, unless all of its line comes along. */
export function nudged(layout: Layout, ids: readonly string[], by: Pull): Site {
  if (!Number.isFinite(by.x + by.y)) return layout.site;
  const chosen = new Set(ids), stays = new Set<string>(), seen = new Set<string>();
  for (const id of chosen) if (!seen.has(id)) {
    const line = [...joined(layout, [id])];
    for (const o of line) seen.add(o);
    if (!line.every((o) => chosen.has(o))) line.forEach((o) => stays.add(o));
  }
  const held = heldOf(layout, withWalls(layout, ids.filter((id) => !stays.has(id)))), ends = endsOf(layout, new Set(held.map((h) => h.id))), on = 1 + GRID / Math.hypot(by.x, by.y);
  // Over a joint of others it goes one step further.
  return settled(layout, held, ends, tears(ends, shift(by.x, by.y)) ? shift(by.x * on, by.y * on) : shift(by.x, by.y)).site;
}
