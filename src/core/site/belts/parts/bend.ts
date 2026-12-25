/** The way round a corner: part of a circle, from the way in of a curve to its way out. */
import { flat, turned } from '../../frames';
import type { Made } from '../../kind';
import type { Placed } from '../../layout';
import type { Pose, Setting, Spot } from '../../types';
import { SIDE } from '../belt';
import type { Ride, Way } from './ride';

export interface CurveSet extends Record<string, Setting> {
  angle: string;
  side: string;
  /** Of the inner edge of the belt. */
  radius: number;
  width: number;
  height: number;
  speed: number;
}

export interface Bend extends Way {
  radius: number;
  /** How far it turns, positive to the left, and the spot it turns round. */
  turn: number;
  middle: Spot;
}

/** With the origin in the middle of all the floor the curve takes up. */
export function bendOf({ angle, side, radius: least, width, height: z }: CurveSet): Bend {
  const a = (Number(angle) * Math.PI) / 180, hand = side === 'right' ? -1 : 1, radius = least + width / 2, half = width / 2 + SIDE;
  const x = -((radius + half) * Math.sin(Math.min(a, Math.PI / 2))) / 2, high = radius - Math.cos(a) * (a > Math.PI / 2 ? radius + half : radius - half), y = (hand * (half - high)) / 2;
  return {
    length: radius * a, radius, turn: hand * a, middle: flat(x, y + hand * radius),
    at: (s) => ({ x: x + radius * Math.sin(s / radius), y: y + hand * radius * (1 - Math.cos(s / radius)), z, yaw: (hand * s) / radius }),
  };
}

/** How something at `at` lies against the way beside it. */
export function besideBend({ radius, turn, middle }: Bend, at: Pose): Pick<Ride, 'side' | 'turn'> {
  const hand = Math.sign(turn), x = at.x - middle.x, y = at.y - middle.y;
  return { side: hand * (radius - Math.hypot(x, y)), turn: turned(at.yaw - Math.atan2(y, x) - (hand * Math.PI) / 2) };
}

export const isCurve = (placed: Placed): placed is Placed & { it: Made<CurveSet> } => placed.kind.id === 'curve';
