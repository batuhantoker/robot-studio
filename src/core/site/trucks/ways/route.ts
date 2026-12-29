/**
 * The way of a truck: straight out of where it stands and on with its head first, then round on the spot where there is
 * room for that, best right before it goes in, with its forks first.
 */
import { flat, out, turned } from '../../frames';
import type { Layout } from '../../layout';
import { type Disc, type Floor, type Point, withMore } from '../../people/ways/floor';
import { lineOf } from '../../people/ways/line';
import { search } from '../../people/ways/search';
import type { Spot } from '../../types';
import { type Known, type There, even, hitIn } from './along';
import type { Berth } from './berth';
import { SLIGHT, meetsAt, nearTo, truckFloor, turnsAt } from './fits';
import { type Leg, runOf } from './run';
import { outOf, reversed } from './tight';

export interface Route {
  legs: Leg[];
  /** Which of the berths it leads to. */
  goal: number;
}

export interface Start {
  at: Spot;
  /** What it stands in: it comes out of there first, the way it has gone in, so that there is always a way back. */
  berth: Berth | null;
}

/** Where it can't turn before it goes in, it is in line so many metres earlier. */
const IN_LINE = 0.5;
/** So many ways are looked at until one is wide enough for all of it, each kept so far off the places where the ones before weren't (m); and so near to its start a hit is one of the first bend (m). */
const TRIES = 7, OFF = 0.35, NEAR = 1.6;
/** More than this it doesn't turn in a bend, but on the spot; and what is further round than this lies behind it (rad). */
const CORNER = 0.6, BEHIND = 1.9;
/** So far on it is seen where a way leads, and so much further out of a berth it comes, where it can't turn before (m). */
const AHEAD = 0.9, FURTHER = 2.4;

const xy = ({ x, y }: Spot): Point => [x, y];
const isAt = ([x, y]: Point, [u, v]: Point): boolean => Math.hypot(u - x, v - y) < 1e-6;
const toward = ([x, y]: Point, [u, v]: Point): number => Math.atan2(v - y, u - x);

/** Its corners are places to turn on: the legs between them, which have none. */
function parted(all: readonly Point[], forks: boolean): Leg[] {
  const line = all.filter((p, i) => !i || !isAt(p, all[i - 1])), legs: Leg[] = [];
  for (let i = 1, from = 0; i < line.length; i++) {
    if (i < line.length - 1 && Math.abs(turned(toward(line[i], line[i + 1]) - toward(line[i - 1], line[i]))) < CORNER) continue;
    legs.push({ line: even(line.slice(from, i + 1)), forks });
    from = i;
  }
  return legs;
}

/** Whether it still gets along there, once something has been moved on the stage. */
export function isOpen(layout: Layout, at: Spot, legs: readonly Leg[], there: There, berths: readonly Berth[]): boolean {
  const floor = truckFloor(layout);
  return !hitIn(floor, legs, { ...there, near: nearTo(floor, there.others, { ...at, of: berths[0].of }, berths) }, berths);
}

interface Plan {
  from: Spot;
  ends: readonly Spot[];
  berths(goal: number): readonly Berth[];
  legs(floor: Floor, points: readonly Point[], goal: number): Leg[] | null;
  /** Whether it goes another way about it once it has hit something there. */
  eases?(hit: Point): boolean;
}

/** The first way that nothing stands in, of those that are found while it keeps off the places where the ones before were too narrow. */
function clearWay(layout: Layout, there: Known, { from, ends, berths, legs: legsOf, eases }: Plan): Route | null {
  const shut: Disc[] = [];
  for (let k = 0; k < TRIES; k++) {
    const floor = withMore(truckFloor(layout), shut), found = search(floor, xy(from), ends, { blocks: there.blocks }), legs = found && legsOf(floor, found.points, found.goal);
    if (!legs) return null;
    const hit = hitIn(floor, legs, there, berths(found.goal));
    if (!hit) return { legs, goal: found.goal };
    if (!eases?.(hit)) shut.push({ x: hit[0], y: hit[1], r: OFF });
  }
  return null;
}

/** Straight out of a berth to where it can turn, or as far as it has to come at the least. */
function mouthOf(floor: Floor, { others, near }: Known, berth: Berth): Spot {
  for (let by = 0; by <= FURTHER; by += 0.1) {
    const at = out(berth, flat(-berth.straight - by));
    if (turnsAt(floor, others, at.x, at.y)) return at;
    if (meetsAt(floor, others, at, [berth], near)) break;
  }
  return out(berth, flat(-berth.straight));
}

const own = (berth: Berth | null, goal: Berth): Berth[] => (berth ? [berth, goal] : [goal]);

/** In one go, but for the turn at the last place before the end that has room for it. */
function smooth(layout: Layout, { at, berth }: Start, goals: readonly Berth[], there: Known): Route | null {
  const plain = truckFloor(layout), start = berth ? mouthOf(plain, there, berth) : at, ends = goals.map((g) => mouthOf(plain, there, g)), head = at.yaw + Math.PI, turns = (p: Point) => turnsAt(plain, there.others, ...p);
  let isStiff = false;
  return clearWay(layout, there, {
    from: start, ends,
    berths: (k) => own(berth, goals[k]),
    // Where there is no room for a bend it turns right at the start.
    eases: ([x, y]) => !isStiff && Math.hypot(x - start.x, y - start.y) < NEAR && turns(xy(start)) && (isStiff = true),
    legs(floor, points, k) {
      const next = points.find((p) => Math.hypot(p[0] - start.x, p[1] - start.y) > AHEAD) ?? points[points.length - 1];
      const isBehind = Math.abs(turned(toward(xy(start), next) - head)) > BEHIND, line = lineOf(floor, [points], { ...(!isStiff && !(isBehind && turns(xy(start))) && { from: head }), ...(!turns(xy(ends[k])) && { to: goals[k].yaw, straight: IN_LINE }) });
      let turn = line.length - 1;
      while (turn >= 0 && !turns(line[turn])) turn--;
      if (turn < 0) return null;
      const legs = [...parted([xy(at), ...line.slice(0, turn + 1)], false), ...parted([...line.slice(turn), xy(goals[k])], true)];
      // Out of a tight spot it has to come straight.
      return Math.abs(turned(runOf(legs[0], floor).yaw[0] - at.yaw)) > SLIGHT && !turns(xy(at)) ? null : legs;
    },
  });
}

/** Out to where it can turn, on to where it can turn again, and in from there. */
function piecewise(layout: Layout, { at, berth }: Start, goals: readonly Berth[], there: Known): Route | null {
  const floor = truckFloor(layout), leaves = outOf(floor, at, berth ? Math.max(0, berth.straight - Math.hypot(berth.x - at.x, berth.y - at.y)) : 0, !berth, there, berth ? [berth] : []);
  const ways = goals.flatMap((goal, k) => { const way = leaves && outOf(floor, goal, goal.straight, false, there, [goal]); return way ? [{ k, way }] : []; });
  if (!leaves || !ways.length) return null;
  const found = clearWay(layout, there, {
    from: leaves.to, ends: ways.map(({ way }) => way.to),
    berths: (k) => own(berth, goals[ways[k].k]),
    legs: (wide, points, k) => [...leaves.legs, ...parted(lineOf(wide, [points], {}), false), ...reversed(ways[k].way.legs)],
  });
  return found && { ...found, goal: ways[found.goal].k };
}

/** The way from there to here, driven backwards: it always gets back to where it has come from, but may find it only from that end. */
function back(layout: Layout, { at, berth }: Start, goals: readonly Berth[], there: Known): Route | null {
  const floor = truckFloor(layout);
  if (berth && isAt(xy(at), xy(berth))) for (const [goal, from] of goals.entries()) {
    const start = { at: from, berth: from }, known = { ...there, near: nearTo(floor, there.others, from, [berth]) }, way = smooth(layout, start, [berth], known) ?? piecewise(layout, start, [berth], known), legs = way && reversed(way.legs);
    if (legs && !hitIn(floor, legs, there, own(berth, from))) return { legs, goal };
  }
  return null;
}

/** The shortest way into one of some berths; null when it can't get to any of them. */
export function routeTo(layout: Layout, start: Start, goals: readonly Berth[], there: There): Route | null {
  const known = { ...there, near: nearTo(truckFloor(layout), there.others, { ...start.at, of: start.berth?.of }, goals) };
  return smooth(layout, start, goals, known) ?? piecewise(layout, start, goals, known) ?? back(layout, start, goals, known);
}
