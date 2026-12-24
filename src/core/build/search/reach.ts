/** What a robot on the stage really reaches, searched on the robot itself: the table of its arm knows nothing of a base in the way. */
import { CLEAR, TABLE, edgesOf, reaching } from '../checks/reach';
import type { Loadout, Measured, Side } from '../checks/types';
import { type Stop, pastEdge } from './sides';
import { type Arm, Pointing } from './ways';

/** A robot as it stands on the stage, its other joints at home. */
export interface Standing {
  arm: Arm;
  /** How high the floor is (m). */
  floor: number;
  stops(q: number[]): Stop | null;
  /** How far the tool goes on below the arm's tip at `q`, pointing down (m): a gripper's jaws reach past the point between them. */
  dip(q: number[]): number;
}

/** The tool's end is this far above what it touches (m): the check for contacts takes a housing for its box. */
const LIFT = 0.01;

/** In steps of a millisecond or less. Where nothing stops the arm, and where it finds no way to stand, it ends with what the table says. */
export function* searchReach({ arm, floor, stops, dip }: Standing, l: Loadout): Generator<void, Measured> {
  const { figure } = reaching(l), edges = edgesOf(l), found: Measured = { floor: { ...figure.floor }, table: { ...figure.table }, blocked: [] };
  let below: number | null = null;
  for (const what of ['floor', 'table'] as const) {
    const most = figure[what], sides = (Object.keys(most) as Side[]).filter((s) => most[s] !== null);
    if (!sides.length) continue;
    const from = Math.min(...sides.map((s) => edges[s])) + CLEAR, to = Math.max(...sides.map((s) => edges[s] + most[s]!));
    const height = floor + LIFT + (what === 'table' ? TABLE : 0);
    let at = new Pointing(arm, height + (below ?? 0)), ways = yield* at.ways(from, to);
    if (below === null && ways.length) {
      below = dip(ways[0][0].q);
      if (below > 1e-3) (at = new Pointing(arm, height + below)), (ways = yield* at.ways(from, to));
    }
    if (!ways.length) continue;
    for (const side of sides) {
      const { past, by } = yield* pastEdge({ at, ways, edges, clear: CLEAR, stops }, side, most[side]!);
      found[what][side] = past;
      if (what === 'floor' && by === 'base') found.blocked.push(side);
    }
  }
  return found;
}
