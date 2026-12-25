/** The ways out of a split: where a good comes to stand that is sent there, and whether the other way stays free then. */
import type { Good } from '../../goods';
import type { LaneId } from './fork';
import { type Run, type Traffic, allAlong, between, goodOf, halfOf, waitsAt } from './lanes';
import { largest, lieOn } from './rails';
import { GAP } from './ride';
import { fieldOf, hasLeft } from './wheels';

export interface Exit {
  /** How far along the last good there is, or could come where none is (m), and for how long that has been about so (s). */
  at: number;
  since: number;
  full: boolean;
}

export type Exits = Record<LaneId, Exit>;

/** A way out without room is full when nothing there has moved by so much (m) for so long (s). */
const MOVED = 0.02, FULL = 0.5;

export function noneFull(): Exits {
  const free = (): Exit => ({ at: 0, since: 0, full: false });
  return { main: free(), side: free() };
}

/** How far along a lane the front of a good is sure to come (m), even if what is there gets no further than it must: just over the end, or where it is now. */
export function endOf(t: Traffic, lane: LaneId, r: Run): number {
  const { length, to, belts } = t.lanes[lane], goes = t.runs.filter((o) => o.go && o.lane === lane), start = belts.at(-1)!.from;
  let end = length + t.now.ahead(to, goodOf(t, goes[0] ?? r)), stops = false;
  for (const o of goes) {
    const half = halfOf(t, o), s = Math.min(end - half, stops ? Math.max(o.s, start) : Infinity);
    // The last belt stops with the first one that doesn't get over, and those after it only get onto that belt.
    stops ||= s <= length;
    end = Math.min(s, length) - half - GAP;
  }
  return Math.min(end, stops ? Math.max(r.s, start) + halfOf(t, r) : Infinity);
}

/** Whether a good with its front at `end` of a lane is off the wheels, and leaves the way free for all that goes along the other one. */
export function leavesWay(t: Traffic, r: Run, lane: LaneId, end: number): boolean {
  if (end >= t.lanes[lane].length - 1e-6) return true;
  const other = t.lanes[lane === 'main' ? 'side' : 'main'], good = goodOf(t, r), [long, wide] = largest(t.fork.width), usual: Good = { ...good, size: [long, wide, good.size[2]] };
  const at = lieOn(t.lanes[lane], r, end - halfOf(t, r)), field = fieldOf(t.fork);
  return hasLeft(field, field.rows - 1, good, at) && allAlong(0, other.length, (on) => between(good, at, usual, other.at(on)));
}

/** Look how it is at both for another good like `r`. */
export function lookOut(t: Traffic, exits: Exits, r: Run): void {
  const next = { ...r, s: waitsAt(t, r) };
  for (const lane of ['main', 'side'] as const) {
    const { length, to } = t.lanes[lane], last = t.runs.filter((o) => o.go && o.lane === lane).at(-1), at = last ? last.s : length + t.now.ahead(to, goodOf(t, r));
    const was = exits[lane], same = Math.abs(at - was.at) < MOVED, since = same ? was.since + t.now.dt : 0;
    exits[lane] = { at: same ? was.at : at, since, full: since >= FULL && !leavesWay(t, next, lane, endOf(t, lane, next)) };
  }
}
