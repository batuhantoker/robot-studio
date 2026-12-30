/** Parcels are as long and as wide as each other, so that they stack in columns, but some are higher and heavier. */
import type { Vec3 } from '../../math/linear/vec';
import { type Good, typeOf } from '../goods';
import { GOODS } from '../loose/ready';

/** What there is of each (m, kg). */
export const SIZES = [{ high: 0.12, mass: 2 }, { high: 0.18, mass: 4 }, { high: 0.24, mass: 6 }] as const;
export const TALLEST = Math.max(...SIZES.map((s) => s.high));

/** Makes a parcel one of them, by a number from 0 to 1. */
export function sized(good: Good, by: number): Good {
  const { high, mass } = SIZES[Math.floor(by * SIZES.length)], [l, w] = good.size, { mass: usual } = typeOf(good.what);
  [good.size, good.mass] = [[l, w, high] as Vec3, (mass * usual) / GOODS.parcel.mass];
  return good;
}
