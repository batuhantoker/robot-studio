/** Where an arm could stand to get to all that its job asks for: the quickest places first, as far as that shows from how far out and how high everything is. */
import { out, turned } from '../../frames';
import { GOODS, type GoodKind } from '../../goods';
import type { Pose, Spot } from '../../types';
import { holdsFor } from '../arm/holds';
import { mostOf } from '../arm/pace';
import { lengthOf } from '../arm/ready';
import type { Arm } from '../arm/types';
import { handy } from '../work/errand';
import type { Foot } from '../stand';
import type { Floor } from './floor';
import type { Need } from './needs';
import { Reach, type Reached } from './reach';

/** An arm that looks for a place: where its foot is, how high its own frame is above that (m), and whether it can be bolted to a stand. */
export interface Seeker {
  arm: Arm;
  foot: Foot;
  up: number;
  bolted: boolean;
}

/** A place for it, and the height of the stand there (m). */
export interface Place {
  at: Spot;
  stand: number;
}

/** A stand is so high at the most (m). */
export const HIGH = 1.2;
/** So many places to a metre are looked at, over the floor and in height; and an arm stands square to the hall if it can, or half or a sixth of that. */
export const GRID = 10;
const SQUARES = [90, 45, 15].map((deg) => (deg * Math.PI) / 180);
/** Its first joint stays so far from its stops (rad). Nearer than this to where it can't go it may not find its way, which counts as so long (m, s); and a lower stand is better, by so little (s a metre). */
const STOPS = 0.05, TIGHT = 0.1, COSTS = 0.3, LOW = 0.1;

/** Where its tool has to get to, any one place of each, and how often from one to the other. */
function workOf({ grip }: Arm, needs: readonly Need[]): { points: Pose[][]; ways: [from: number, to: number, times: number][] } {
  const points: Pose[][] = [], known = new Map<string, number>(), number = (item: string, all: readonly Pose[], up: number): number => {
    const key = [item, ...[all[0].x, all[0].y, all[0].z + up].map((v) => Math.round(v * 100))].join(), was = known.get(key);
    if (was !== undefined) return was;
    known.set(key, points.length);
    return points.push(all.map((p) => ({ ...p, z: p.z + up }))) - 1;
  };
  const ways = needs.map(({ good, from, lies, to, places, any, times }): [number, number, number] => {
    const [{ at: [, , up] }] = holdsFor(grip, good, (GOODS[good.what] as GoodKind).steel);
    return [number(from, [lies], up), number(to, any ? places : places.slice(0, 1), up), times];
  });
  return { points, ways };
}

/** The narrowest angle with all these directions in it: its middle, and how wide it is (rad). */
function fan(ways: readonly number[]): { middle: number; wide: number } {
  const all = ways.map((v) => turned(v)).sort((a, b) => a - b), gaps = all.map((v, i) => (all[i + 1] ?? all[0] + 2 * Math.PI) - v), most = Math.max(...gaps), after = gaps.indexOf(most), wide = 2 * Math.PI - most;
  return { middle: (all[after + 1] ?? all[0]) + wide / 2, wide };
}

/** The steps of the grid that are no further than this from one of each. */
function steps(all: readonly (readonly number[])[], far: number): number[] {
  const from = Math.ceil((Math.max(...all.map((vs) => Math.min(...vs))) - far) * GRID), to = Math.floor((Math.min(...all.map((vs) => Math.max(...vs))) + far) * GRID);
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => (from + i) / GRID);
}

/** `given`, the place it has, comes first if there is room for it. `gets` says whether it would reach everything from anywhere if nothing stood there. */
export function placesFor({ arm, foot, up, bolted }: Seeker, needs: readonly Need[], floor: Floor, given: Place): { places: Place[]; gets: boolean } {
  const long = lengthOf(arm, arm.ready), reach = new Reach(arm, long), { turns, axis: [ax, ay] } = reach, { points, ways } = workOf(arm, needs), often = ways.reduce((sum, [, , n]) => sum + n, 0), { joints, parts } = mostOf(arm), last = joints.length - 1;
  const stands = bolted ? Array.from({ length: HIGH * GRID + 1 }, (_, i) => i / GRID) : [0], found: (Place & { takes: number })[] = [];
  let gets = false;

  /** How long it takes from one to the other, so far out and that way from its first joint, or null where it doesn't get to all of them. */
  const takes = (work: readonly { yaw: number; out: number; dir: number; high: number }[], stand: number): number | null => {
    const all: Reached[] = [];
    for (const { out: far, high } of work) {
      const there = reach.at(far, high - up - stand);
      if (!there) return null;
      all.push(there);
    }
    const time = ways.reduce((sum, [i, j, n]) => {
      const [a, b, p, q] = [work[i], work[j], all[i].q, all[j].q], by = Math.abs(turned(b.dir - a.dir)), wrist = Math.abs(turned(b.yaw - a.yaw - (b.dir - a.dir)));
      return sum + n * Math.max(by / joints[0], ...joints.slice(1).map((v, k) => Math.abs(p[k + 1] - q[k + 1]) / v), wrist / joints[last], Math.hypot(by * Math.max(a.out, b.out), a.out - b.out) / parts);
    }, 0);
    return time / often + (Math.min(...all.map((r) => r.spare)) < TIGHT ? COSTS : 0) + LOW * stand;
  };

  const over = (axis: 'x' | 'y') => steps(points.map((all) => all.map((p) => p[axis])), long);
  if (turns) for (const x of over('x')) for (const y of over('y')) {
    const work = points.map((all) => (all.length > 1 ? handy(all, [x, y], long)[0] : all[0])).map((p) => ({ yaw: p.yaw, out: Math.hypot(p.x - x, p.y - y), dir: Math.atan2(p.y - y, p.x - x), high: p.z }));
    const { middle, wide } = fan(work.map((w) => w.dir)), play = turns.half - STOPS - wide / 2, best = middle - turns.middle;
    const spots = SQUARES.map((by) => Math.round(best / by) * by).filter((yaw) => Math.abs(yaw - best) <= play).map((yaw) => out({ x, y, yaw: turned(yaw) }, { x: -ax, y: -ay, yaw: 0 }));
    for (const stand of spots.length ? stands : []) {
      const time = takes(work, stand), at = time !== null && spots.find((s) => floor.isFree(s, foot, stand));
      gets ||= time !== null;
      if (at) found.push({ at, stand, takes: time });
    }
  }
  return { places: [...(floor.isFree(given.at, foot, given.stand) ? [given] : []), ...found.sort((a, b) => a.takes - b.takes)], gets };
}
