/** Where a truck is on the stage. */
import { into, out } from '../../frames';
import { clean } from '../../people/walk/walker';
import type { Spot } from '../../types';
import type { TruckBody } from '../body';

export interface Standing {
  /** Where its item stands. */
  at: Spot;
  m: Pick<TruckBody, 'at'>;
}

export const hereOf = ({ at, m }: Standing): Spot => out(at, m.at);

export function standAt({ at, m }: Standing, { x, y, yaw }: Spot): void {
  const p = into(at, { x, y, yaw });
  m.at = { x: clean(p.x), y: clean(p.y), yaw: clean(p.yaw) };
}
