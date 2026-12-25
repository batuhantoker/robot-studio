/** The small wheels in a split that send goods aside: rows of them, each turned just before a good comes over it. */
import { type Good, lengthAlong } from '../../goods';
import type { Pose } from '../../types';
import type { Fork, LaneId } from './fork';

/** Rows are about this far apart (m), and turn by a quarter in this time (s). */
const PITCH = 0.1, QUARTER = 0.3;

export interface Field {
  /** Where along the item the first row begins, how far each one reaches, and how many there are. */
  from: number;
  pitch: number;
  rows: number;
  /** Half of what they cover across. */
  half: number;
  /** Seconds they take to turn from straight on to aside. */
  takes: number;
}

/** From where the lanes part to where the middle of what goes aside has left the main belt, and a little on for its corner. */
export function fieldOf({ length, hold, cross, width, angle }: Fork): Field {
  const from = hold - length / 2, long = cross + width / 2 / Math.tan(angle) + 0.15 - from, rows = Math.round(long / PITCH);
  return { from, pitch: long / rows, rows, half: width / 2, takes: (QUARTER * angle) / (Math.PI / 2) };
}

/** Whether a good has left a row behind it. What goes aside leaves it over its edge. */
export function hasLeft({ from, pitch, half }: Field, row: number, good: Good, { x, y, yaw }: Pose): boolean {
  return x - lengthAlong(good, yaw) / 2 >= from + (row + 1) * pitch || Math.abs(y) - lengthAlong(good, yaw + Math.PI / 2) / 2 > half;
}

/** The furthest row the front of a good has come to; -1 before the first. */
export const rowAt = ({ from, pitch, rows }: Field, good: Good, { x, yaw }: Pose): number =>
  Math.min(Math.ceil((x + lengthAlong(good, yaw) / 2 - from) / pitch - 1e-6), rows) - 1;

/** How far a row is turned for a lane: 0 is straight on, 1 aside. */
export const turnFor = (lane: LaneId): number => (lane === 'side' ? 1 : 0);

/** Whether every row a good lies on is turned for its lane. */
export function isSet(field: Field, turns: readonly number[], lane: LaneId, good: Good, at: Pose): boolean {
  const last = rowAt(field, good, at);
  return turns.every((turn, row) => row > last || Math.abs(turn - turnFor(lane)) < 1e-6 || hasLeft(field, row, good, at));
}
