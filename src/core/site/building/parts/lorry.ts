/** A lorry that stands backed up to a wall, its floor level with that of the hall: a closed box, open towards the door, and its cab. */
import type { Vec3 } from '../../../math/linear/vec';
import { upon } from '../../frames';
import type { Solid } from '../../kind';
import { THICK } from './shell';

/** From the wall to its box, how long, wide and high that is, and how thick its sides are; then the cab behind a gap (m). */
export const LORRY = { off: THICK + 0.06, long: 5.4, wide: 2.55, high: 2.85, thick: 0.05, gap: 0.35, cab: { long: 1.75, wide: 2.4, high: 2.6 } };
/** From the face of the wall to the middle of a truck that is in there with its door shut behind it (m). */
export const INSIDE = 1.75;

/** In the frame of the dock, with x going out of the hall. */
export function lorry(): Solid[] {
  const { off, long, wide, high, thick, gap, cab } = LORRY, middle = off + long / 2;
  const box = (part: string, x: number, y: number, z: number, size: Vec3): Solid => ({ part, shape: 'box', at: upon(z, x, y), size, beyond: true });
  return [
    ...[1, -1].map((s) => box('lorry side', middle, (s * (wide - thick)) / 2, 0, [long, thick, high])),
    box('lorry front', off + long - thick / 2, 0, 0, [thick, wide - 2 * thick, high]),
    box('lorry roof', middle, 0, high, [long, wide, thick]),
    box('cab', off + long + gap + cab.long / 2, 0, 0, [cab.long, cab.wide, cab.high]),
  ];
}
