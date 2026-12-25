/** A robot built from two of the library: an arm standing on a base, with a tool at its end. */
import { type PurposeId, isPurpose } from '../purpose/table';
import { isEffectorKind } from '../robot/effectors/kinds';
import type { EffectorKind } from '../robot/schema/types';

/** Metres ahead of and to the left of the deck's middle, and the turn from facing ahead (rad). */
export interface Place {
  x: number;
  y: number;
  yaw: number;
}

export interface RobotBuild {
  /** Catalog ids. */
  base: string;
  arm: string;
  /** Null for a bare flange. An arm that comes with a gripper keeps its own. */
  tool: EffectorKind | null;
  at: Place;
  /** What it is meant to lift, or to press with (kg). */
  load: number;
  /** What it is for, if anybody said. Like the load it changes nothing on the robot. */
  purpose?: PurposeId;
}

/** More than any arm lifts (kg), and further than any deck reaches (m). */
export const HEAVY = 1000;
const FAR = 2;

/** Within `most` of zero. */
const num = (v: unknown, fallback: number, most: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, -most), most) : fallback);

/** A recipe read back from storage, a file or a link; null when it names no base or no arm. */
export function parseBuild(raw: unknown): RobotBuild | null {
  const r = raw as Partial<RobotBuild> | null;
  if (!r || typeof r !== 'object' || typeof r.base !== 'string' || typeof r.arm !== 'string' || !r.base || !r.arm) return null;
  const at = (r.at ?? {}) as Partial<Place>, turn = num(at.yaw, 0, 100);
  return {
    base: r.base, arm: r.arm,
    tool: isEffectorKind(r.tool) && r.tool !== 'flange' ? r.tool : null,
    at: { x: num(at.x, 0, FAR), y: num(at.y, 0, FAR), yaw: turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI)) },
    load: Math.max(0, num(r.load, 1, HEAVY)),
    ...(isPurpose(r.purpose) && { purpose: r.purpose }),
  };
}
