/** Pallets that are swapped when they are done with: a full one for an empty one, an emptied one for a full one. */
import { type GoodId, inStore } from '../../goods';
import type { Now } from '../../run/behaviour';
import type { Pose } from '../../types';

/** It stands there for so long, and then what is on it goes, or comes, within so long (s). */
const STANDS = 4, FADES = 0.8;

export interface Swap {
  /** Seconds since it was done with, or since the next one began to come. */
  since: number;
  comes: boolean;
}

export const noSwap = (): Swap => ({ since: 0, comes: false });

/** With every step: `done` says whether it is done with, `fresh` is what lies on the next one. */
export function swaps(now: Now<unknown, Swap>, done: boolean, fresh: readonly { what: GoodId; at: Pose }[]): void {
  const { m, dt } = now, goods = now.goods();
  m.since = done || m.comes ? m.since + dt : 0;
  if (m.comes) {
    const part = m.since / FADES;
    for (const g of goods) g.fade = part < 1 ? part : undefined;
    m.comes = part < 1;
    return;
  }
  const part = (m.since - STANDS) / FADES;
  if (part <= 0) return;
  if (!goods.length) {
    for (const { what, at } of fresh) inStore(now.make(what, at)).fade = 0;
    [m.since, m.comes] = [0, true];
  } else if (part < 1) for (const g of goods) g.fade = 1 - part;
  else for (const g of goods) now.drop(g);
}

/** While it is being swapped nothing is taken from it or put on it. */
export const isSwapping = (now: Pick<Now, 'goods'>): boolean => now.goods().some((g) => g.fade !== undefined);
