/** When somebody stands in another's way: they are asked, and go aside until the other is past. */
import { turned } from '../../../frames';
import { swing } from '../../hands/room';
import { PERSON } from '../../person';
import { type Disc, type Point, floorOf, withMore } from '../../ways/floor';
import { lineOf } from '../../ways/line';
import { type Found, search } from '../../ways/search';
import { type Track, placeAt, trackOf, yawAt } from '../../ways/track';
import { cellsShut } from '../cells';
import { airBetween, blocksOf, discsOf, frontOf, halfOf } from '../shape';
import { type Load, type Walk, type Walker, halt, spotOf } from '../walker';
import { type Someone, near, others, someone } from './crowd';

/** Seconds somebody stays aside at the most. */
const STAYS = 20;
/** Metres between somebody who is aside and the line of the other: a robot gets more, so that it can turn there too. */
const clearOf = ({ r, what, m }: Someone): number => (what === 'robot' ? 0.75 + r : 0.45 + halfOf(m?.load ?? null));
/** Air between that line and what is carried (m), and how far round they look for a way to hold it clear of it (rad). */
const AIR = 0.08, ROUND = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, 3];
/** Who only walks by goes so much further out of the way: there may be something to turn at the end of it (m). */
const FAR = 0.4;
/** Whoever comes out of a narrow stretch this near is waited for, and whoever is no further ahead can be asked to make way (m). */
const OUT = 3, AHEAD = 5;
/** A robot that comes at them they see so many seconds before (s), and only when it is faster than this (m/s). */
const SEES = 3, MOVES = 0.1;
/** Before a robot that doesn't get out of their way they go out of its way after so long, and before somebody who can't after so long; a robot that stands for that long they don't wait for any more (s). */
const PATIENT = 3, HELD = 1, STOOD = 6;

/** The rest of the way that a truck shows it is on. */
function shown({ line = [], x, y }: Someone): readonly Point[] {
  const far = line.map(([u, v]) => Math.hypot(u - x, v - y));
  return line.slice(far.indexOf(Math.min(...far)));
}

/** Where somebody will come by: the rest of their line, or what they ask for. A robot goes straight on; and where it stands before somebody, it wants to go where they come from. */
function wayOf(other: Someone, now: Walker): readonly Point[] {
  const { m, x, y, vx, vy, asks, line } = other;
  if (asks?.who === now.id) return asks.line;
  const all: Point[] = [[x, y]], floor = floorOf(now.around.layout), add = (walk: Walk, from: number, to: number) => {
    const track = trackOf(walk.line, floor);
    for (let s = from; s <= Math.min(to, track.long); s += track.pace || 1) all.push(placeAt(track, s));
  };
  if (m?.walk) add(m.walk, m.walk.s, Infinity);
  if (m) return all;
  if (line?.length) all.push(...shown(other));
  else for (let t = 0.25; t <= 2 * SEES; t += 0.25) all.push([x + vx * t, y + vy * t]);
  if (now.m.walk && !now.m.yields) add(now.m.walk, 0, now.m.walk.s);
  return all;
}

const apart = (way: readonly Point[], [x, y]: Point): number => way.reduce((least, [u, v]) => Math.min(least, Math.hypot(u - x, v - y)), Infinity);

/** The nearest other who is in the way on the next metres of a line, with their body or with what they carry. */
export function whoBlocks(now: Walker, track: Track): Someone | undefined {
  const { m } = now, { s, aside } = m.walk!, here = spotOf(now), round = near(now).filter((o) => Math.hypot(o.x - here.x, o.y - here.y) < AHEAD + 1.5);
  for (let u = s; u <= Math.min(s + AHEAD, track.long); u += 0.2) {
    const [x, y] = placeAt(track, u, aside), own = discsOf({ x, y, yaw: yawAt(track, u), r: PERSON.r, m }), who = round.find((o) => airBetween(own, discsOf(o)) < 0.06);
    if (who) return who;
  }
  return undefined;
}

/** The room round somebody's middle that they turn in (m). */
const turnsIn = (load: Load | null): number => (load ? swing(load.size, load.yaw) : PERSON.r);

/** Whether one of two goes aside who ask each other: who is making way already or has a narrow stretch to come out of goes first, unless the other has nowhere to go; else it is by their names. */
function givesWay(now: Walker, { id, m: other }: Someone): boolean {
  const { m } = now;
  if (m.asks !== id || other!.yields === now.id) return true;
  if (m.yields === id) return false;
  if (other!.penned > now.time) return true;
  return !m.claim === !other!.claim ? now.id > id : !m.claim;
}

/** Whether a robot is about to come where somebody stands. */
function comesAt(now: Walker, other: Someone): boolean {
  const { what, x, y, r, vx, vy, line } = other, v = Math.hypot(vx, vy);
  if (what !== 'robot' || v < MOVES || now.m.walk) return false;
  const at = spotOf(now), dx = at.x - x, dy = at.y - y, soon = v * SEES + r + PERSON.r, near = r + PERSON.r + 0.15;
  if (line?.length) return Math.hypot(dx, dy) < soon && apart(shown(other), [at.x, at.y]) < near;
  const ahead = (dx * vx + dy * vy) / v, off = Math.abs(dx * vy - dy * vx) / v;
  return ahead > 0 && ahead < soon && off < near;
}

/** Which way they face there: towards whom they let by, or as near to that as keeps what they carry out of the way. */
function facing({ m }: Walker, at: Point, way: readonly Point[], other: Someone): number {
  const yaw = Math.atan2(other.y - at[1], other.x - at[0]);
  if (!frontOf(m.load)) return yaw;
  const r = halfOf(other.m?.load ?? null), comes = way.map(([x, y]) => ({ x, y, r })), airAt = (by: number) => airBetween(discsOf({ x: at[0], y: at[1], yaw: yaw + by, r: PERSON.r, m }), comes);
  return turned(yaw + (ROUND.find((by) => airAt(by) >= AIR) ?? ROUND.reduce((best, by) => (airAt(by) > airAt(best) ? by : best))));
}

/** Trucks that ask somebody to make way, but for one of them. */
const asking = (now: Walker, but: string): Someone[] => others(now).filter((o) => o.id !== but && o.asks?.who === now.id);

/** Find a place out of the other's way, past them if there is no other; false when there is none. */
function aside(now: Walker, other: Someone): boolean {
  const { m } = now, floor = floorOf(now.around.layout), { x, y } = spotOf(now), round = others(now).filter((o) => o.id !== other.id && !(o.m?.walk && o.m.speed > 0.05));
  // Where one of them can't turn for the other and what they hold, they need to be further apart.
  const turns = other.m && (other.m.met === now.id || m.met === other.id) && (other.m.load || m.load) ? turnsIn(other.m.load) + turnsIn(m.load) : 0;
  const way = [...wayOf(other, now), ...asking(now, other.id).flatMap((o) => o.asks!.line)], seek = (all: readonly Someone[], more = 0): [Found, Disc[]] | null => {
    const clear = (u: number, v: number, room: number) => room > 0.36 && apart(way, [u, v]) > clearOf(other) + more && Math.hypot(u - other.x, v - other.y) > turns;
    const blocks = [...blocksOf(all, m.load, 0.02), ...cellsShut(now)], got = search(floor, [x, y], [], { blocks, until: clear });
    return got && [got, blocks];
  };
  const [found, blocks] = (m.strolls ? seek([...round, other], FAR) : null) ?? seek([...round, other]) ?? seek(round) ?? [null, []];
  if (!found) return false;
  [m.yields, m.until, m.from, m.passed] = [other.id, now.time + STAYS, [x, y], false];
  const stays = found.points.length < 2, line: Point[] = stays ? [[x, y], [x, y]] : lineOf(withMore(floor, blocks), [found.points]), end = line[line.length - 1];
  halt(m);
  m.walk = { line, goal: { x: end[0], y: end[1], yaw: turns ? null : facing(now, end, way, other) }, s: 0, aside: 0, steps: stays || turns > 0 };
  return true;
}

/** Out of the way of somebody who is on the move; false when there is nowhere to go. */
export function letsPast(now: Walker, id: string): boolean {
  const other = someone(now, id);
  if (!other?.m?.walk || now.m.penned > now.time) return false;
  if (aside(now, other)) return true;
  now.m.penned = now.time + 2;
  return false;
}

/** Whether somebody is still to come by where one was, or out of a narrow stretch near there. Once is enough: they may come back later. */
function isToCome(now: Walker, other: Someone): boolean {
  const { m } = now, [x, y] = m.from, isBy = Math.hypot(other.x - x, other.y - y) < clearOf(other);
  if (isBy && !(other.m && !other.m.walk && other.still > 0.5)) return (m.passed = true);
  if (!m.passed && apart(wayOf(other, now), m.from) < clearOf(other)) return true;
  if (!other.m?.claim || !other.m.walk) return false;
  const [u, v] = placeAt(trackOf(other.m.walk.line, floorOf(now.around.layout)), other.m.claim[1]);
  return Math.hypot(u - x, v - y) < OUT;
}

/** Whether they are making way for somebody now: whoever asks them gets it, if there is anywhere to go. */
export function makesWay(now: Walker): boolean {
  const { m } = now;
  if (m.yields) {
    const other = someone(now, m.yields), isAsked = !!other && (other.m?.asks ?? other.asks?.who) === now.id;
    if (other && now.time < m.until && (other.m || other.still < STOOD || isAsked) && (m.walk || isAsked || isToCome(now, other))) {
      if (m.walk || m.penned > now.time) return true;
      // Whoever had their hands on something goes on from there, and may find them in the way again; and so may a truck that asks as well.
      const { x, y } = spotOf(now), { until } = m, again = other.m?.asks === now.id ? other : asking(now, other.id).find((o) => apart(o.asks!.line, [x, y]) < clearOf(o));
      if (again) {
        aside(now, again);
        [m.until, m.penned] = [until, now.time + 2];
      }
      return true;
    }
    m.yields = '';
    halt(m);
    return false;
  }
  if (m.penned > now.time) return false;
  const before = m.walk && m.stuck > PATIENT ? whoBlocks(now, trackOf(m.walk.line, floorOf(now.around.layout))) : undefined;
  // Whoever has their hands on something can't go, so who only wants to turn there does.
  const isHeld = ({ id, m: o }: Someone) => m.walk && m.stuck > HELD && m.met === id && !!o?.deed && o.deed.step !== 'goes';
  for (const o of others(now)) if ((o.m?.asks === now.id && givesWay(now, o)) || o.asks?.who === now.id || comesAt(now, o) || (o === before && o.what === 'robot') || isHeld(o)) {
    if (aside(now, o)) return true;
    m.penned = now.time + 2;
  }
  return false;
}
