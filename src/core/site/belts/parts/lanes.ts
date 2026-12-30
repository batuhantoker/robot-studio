/** Goods on two lanes that meet: they go one after the other, and none goes where one before it stands or still has to pass. */
import { into } from '../../frames';
import { type Good, lengthAlong } from '../../goods';
import { GOODS } from '../../loose/ready';
import type { Now } from '../../run/behaviour';
import { boxOf } from '../../run/lay';
import { overlap } from '../../solids';
import type { Pose } from '../../types';
import type { Fork, LaneId } from './fork';
import { fits, guide, lieOn, lying } from './rails';
import { GAP, type Ride, type Way, moved } from './ride';

/** Kept in the order they go: first those that were let go on, then those that still wait for it. */
export interface Run extends Ride {
  lane: LaneId;
  go: boolean;
}

/** A belt of its own under a lane, from so far along that on. */
export interface Piece {
  belt: number;
  from: number;
  /** It carries every good by itself; any other stops all it carries with the first one that stops. */
  loose?: true;
}

export interface Lane extends Way {
  /** The ports it comes from and leads to. */
  from: string;
  to: string;
  belts: readonly Piece[];
}

/** The lanes at this moment, and the goods on them by their id. */
export interface Traffic {
  now: Now;
  fork: Fork;
  lanes: Readonly<Record<LaneId, Lane>>;
  runs: Run[];
  goods: ReadonlyMap<string, Good>;
}

const TINY = 1e-6;
/** How close to each other the places are where a good is looked at on its way (m). */
const STRIDE = 0.05;
/** What is lifted this high is out of the way (m). */
const TALL = Math.max(...Object.values(GOODS).map((g) => g.size[2]));

/** As much of `most` as `can` holds for. */
export function upTo(most: number, can: (by: number) => boolean): number {
  if (can(most)) return most;
  let near = 0, far = most;
  if (can(TINY)) for (let i = 0; i < 16; i++) {
    const mid = (near + far) / 2;
    if (can(mid)) near = mid;
    else far = mid;
  }
  return near;
}

/** How far apart two goods are at least (m): 0 where that isn't sure, below 0 where they come closer than `air`. */
export function between(a: Good, p: Pose, b: Good, q: Pose, air = GAP): number {
  const far = Math.hypot(p.x - q.x, p.y - q.y) - (Math.hypot(a.size[0], a.size[1]) + Math.hypot(b.size[0], b.size[1])) / 2 - air;
  return far > 0 ? far : overlap(boxOf(a, p, air), boxOf(b, q, air)) <= TINY ? 0 : -1;
}

/** Whether there is room all along a way, `gap` being how much there is at a place on it. Where there is plenty, the next ones needn't be looked at. */
export function allAlong(from: number, to: number, gap: (s: number) => number): boolean {
  for (let s = from; s < to;) {
    const free = gap(s);
    if (free < 0) return false;
    s += STRIDE * Math.max(1, Math.floor((free - 0.1) / STRIDE));
  }
  return true;
}

/** Forgets the goods that are gone. One that someone has taken still counts while it is over its place. */
export function traffic(now: Now, fork: Fork, lanes: Traffic['lanes'], runs: Run[]): Traffic {
  const goods = new Map(now.goods().map((g) => [g.id, g]));
  for (const r of runs) {
    const taken = goods.has(r.good) ? undefined : now.around.good(r.good);
    if (!taken) continue;
    const place = lieOn(lanes[r.lane], r), at = into(now.at, now.around.where(taken));
    if (Math.abs(at.z - place.z) < TALL && between(taken, place, taken, { ...at, z: place.z }, 0) < 0) goods.set(r.good, taken);
  }
  runs.splice(0, Infinity, ...runs.filter((r) => goods.has(r.good)));
  return { now, fork, lanes, runs, goods };
}

export const goodOf = ({ goods }: Traffic, r: Run): Good => goods.get(r.good)!;
/** Whether it is still this item's, so that it goes on by itself. */
export const isOn = (t: Traffic, r: Run): boolean => goodOf(t, r).on === t.now.id;
export const halfOf = (t: Traffic, r: Run): number => lengthAlong(goodOf(t, r), r.turn) / 2;

/** How far the front of a good is past the end of a way, and its back past the start (m). */
const front = (way: Way, good: Good, at: Pose): number => { const p = into(way.at(way.length), at); return p.x + lengthAlong(good, p.yaw) / 2; };
const back = (way: Way, good: Good, at: Pose): number => { const p = into(way.at(0), at); return p.x - lengthAlong(good, p.yaw) / 2; };

/** Whether a good can be at `s`: clear of those `before` it, and of the way they still have to go on the other lane. */
function clear(t: Traffic, r: Run, s: number, before: readonly Run[]): boolean {
  const good = goodOf(t, r), at = lieOn(t.lanes[r.lane], r, s);
  return before.every((o) => {
    const other = goodOf(t, o), way = t.lanes[o.lane];
    if (between(good, at, other, lieOn(way, o)) < 0) return false;
    // At the same places every time, so that what waits there doesn't creep.
    return o.lane === r.lane || !isOn(t, o) || allAlong((Math.floor(o.s / STRIDE) + 1) * STRIDE, way.length, (on) => between(good, at, other, lieOn(way, o, on)));
  });
}

/** Whether it gets as far as `to` without a stop when it goes `by` in this step, while those before it, which have made theirs already, go on as fast or stand where they are. */
export function runsThrough(t: Traffic, r: Run, by: number, to: number, before: readonly Run[], stands: (o: Run) => boolean): boolean {
  const way = t.lanes[r.lane], good = goodOf(t, r);
  return before.every((o) => allAlong(0, to - r.s, (on) => {
    const at = lieOn(way, r, Math.min(r.s + by + on, to)), p = lieOn(t.lanes[o.lane], o, stands(o) ? o.s : o.s + on);
    // Goods that turn against each other come a little closer between the places looked at. Both may move, so each has half of what is between them.
    return between(good, at, goodOf(t, o), p, Math.abs(p.yaw - at.yaw) < TINY ? GAP : GAP + 0.005) / 2;
  }));
}

export interface Limits {
  /** No further along its lane than this. */
  until?: number;
  /** What else has to hold where it is. */
  may?(at: Pose): boolean;
}

/** As far as a good can go on from where it is, up to `step`. */
function furthest(t: Traffic, r: Run, step: number, before: readonly Run[], { until = Infinity, may }: Limits): number {
  const good = goodOf(t, r), way = t.lanes[r.lane];
  let ahead: number | undefined;
  const can = (s: number): boolean => {
    const at = lieOn(way, r, s), past = front(way, good, at);
    return s <= until + TINY && (past < -1 || past <= (ahead ??= t.now.ahead(way.to, good)) + TINY) && (!may || may(at)) && clear(t, r, s, before);
  };
  return r.s + upTo(step, (by) => can(r.s + by));
}

/** Move a good on as its belt runs, by `step` at most, and stop the belts it lies on when it stops; returns how far it went. `ran` is how far each belt has run in this step. */
export function moveOn(t: Traffic, r: Run, step: number, ran: number[], before: readonly Run[], limits: Limits = {}): number {
  const { belts } = t.lanes[r.lane], on = belts.filter((b) => b.from <= r.s).at(-1) ?? belts[0], good = goodOf(t, r), from = r.s;
  if (isOn(t, r)) r.s = furthest(t, r, on.loose ? step : ran[on.belt], before, limits);
  const went = r.s - from;
  belts.forEach((b, i) => {
    if (b.from <= from && (belts[i + 1]?.from ?? Infinity) > from - halfOf(t, r)) ran[b.belt] = Math.min(ran[b.belt], went);
  });
  if (went > 0) {
    guide(r, good, t.fork.width, went);
    good.at = lieOn(t.lanes[r.lane], r);
  }
  return went;
}

/** Hand on what has passed the end of its lane. */
export function handOn(t: Traffic): void {
  for (const r of [...t.runs]) {
    const { length, to } = t.lanes[r.lane];
    if (r.s <= length || !isOn(t, r)) continue;
    t.runs.splice(t.runs.indexOf(r), 1);
    t.now.pass(goodOf(t, r), to, r.s - length);
  }
}

/** Where along its lane a good waits to be let go on: with its front at the line, but past the way in itself. */
export const waitsAt = (t: Traffic, r: Run): number => Math.max(t.fork.hold - halfOf(t, r), 0.05);

/** How far the front of a good may come in by a way in: to that line, or up to the last one there. */
export function roomIn(t: Traffic, lane: LaneId, good: Good, there: readonly Run[]): number {
  const way = t.lanes[lane], lies = lying(t.now, way.from, good), most = fits(good, lies, t.fork.width) ? Math.max(t.fork.hold, lengthAlong(good, lies.turn) / 2 + 0.05) : 0;
  return Math.min(most, ...there.map((r) => back(way, goodOf(t, r), lieOn(t.lanes[r.lane], r)) - GAP));
}

/** A good has come in, its middle `over` metres past the way in. */
export function comeIn(runs: Run[], way: Way, lane: LaneId, good: Good, over: number): void {
  const { y: side, yaw: turn } = into(way.at(0), good.at), r: Run = { good: good.id, lane, s: over, side, turn, go: false };
  runs.push(r);
  good.at = lieOn(way, r);
}

/** The lanes have changed: goods keep their distance from the way in. What lies where it lay stays, if it still fits, also in someone's hand; of the others, those that have no place any more, or not all of their way, are gone. */
export function keepOn(now: Now, fork: Fork, lanes: Traffic['lanes'], runs: Run[]): void {
  const t = traffic(now, fork, lanes, [...runs]), kept: Run[] = [];
  for (const r of t.runs) {
    const good = goodOf(t, r), way = lanes[r.lane], here = isOn(t, r);
    if (here && !r.go) r.s = Math.min(r.s, waitsAt(t, r));
    const at = lieOn(way, r), hangsIn = () => back(way, good, at) < now.coming(way.from) + GAP - TINY, hangsOut = () => front(way, good, at) > now.ahead(way.to, good) + TINY;
    if (here && (!fits(good, r, fork.width) || (moved(good.at, at) && (r.s > way.length || hangsIn() || hangsOut() || !clear(t, r, r.s, kept))))) now.drop(good);
    else {
      if (here) good.at = at;
      kept.push(r);
    }
  }
  runs.splice(0, Infinity, ...kept);
}
