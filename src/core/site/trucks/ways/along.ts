/** Whether all of a truck fits along the legs of a way, turning as it does there. */
import { turned } from '../../frames';
import type { Solid } from '../../kind';
import type { Disc, Floor, Point } from '../../people/ways/floor';
import { evenly } from '../../people/ways/line';
import type { Berth } from './berth';
import { type Near, SLIGHT, meetsAt, turnsAt } from './fits';
import { type Leg, runOf } from './run';

/** Who else is there: whom its middle keeps off, and what it mustn't touch of them. */
export interface There {
  blocks: readonly Disc[];
  others: readonly Solid[];
}
export interface Known extends There {
  near: Near;
}

/** So much it may turn between two places that are looked at (rad). */
const FINE = 0.1;

/** Twice, as corners make the first steps of the once evened line shorter. */
export const even = (line: readonly Point[]): Point[] => evenly(evenly(line));

/** The first point on a leg where all of it doesn't fit; null when it fits everywhere. */
function hitOn(floor: Floor, leg: Leg, { others, near }: Known, berths: readonly Berth[]): Point | null {
  const { yaw } = runOf(leg, floor);
  return leg.line.find(([x, y], i) => {
    const [u, v] = leg.line[i && i - 1], was = yaw[i && i - 1], by = yaw[i] - was, n = Math.max(1, Math.ceil(Math.abs(by) / FINE));
    return Array.from({ length: n }, (_, k) => (k + 1) / n).some((t) => meetsAt(floor, others, { x: u + (x - u) * t, y: v + (y - v) * t, yaw: was + by * t }, berths, near));
  }) ?? null;
}

/** On any of them, or where it turns between two. */
export const hitIn = (floor: Floor, legs: readonly Leg[], there: Known, berths: readonly Berth[]): Point | null => legs.reduce<Point | null>((hit, leg, i) => {
  if (hit) return hit;
  const isTurned = i > 0 && Math.abs(turned(runOf(leg, floor).yaw[0] - (runOf(legs[i - 1], floor).yaw.at(-1) ?? 0))) > SLIGHT;
  return isTurned && !turnsAt(floor, there.others, ...leg.line[0]) ? leg.line[0] : hitOn(floor, leg, there, berths);
}, null);
