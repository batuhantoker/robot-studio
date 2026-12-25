/** The strips that hang in the mouth of a housing: which goods push them aside, and when they last fell back. */
import type { Now } from '../../run/behaviour';
import type { Seen } from './joint';

/** How high over the belt they are fixed, and how long they are (m). */
export const STRIPS = { up: 0.36, long: 0.35 };
/** They hang again this long after they slid off (s): a quarter of the swing of a strip as long as this. */
const BACK = 0.3;

/** A good under them: how far past them it ends and begins, and what of them it takes along (m). */
export interface Under {
  good: string;
  rear: number;
  front: number;
  side: number;
  wide: number;
  high: number;
}

export interface StripMemory {
  under: Under[];
  /** What they last slid off, and when (s since the start). */
  fell: (Under & { time: number }) | null;
}

export const hanging = (): StripMemory => ({ under: [], fell: null });

/** How far past them the end of a good can be before they slide off it. */
export const reachOf = (high: number): number => Math.sqrt(Math.max(0, STRIPS.long ** 2 - (STRIPS.up - high) ** 2));

/** `goods` are all that may be near, and the strips hang at `x`; everything goes the way of x. */
export function brush(now: Now, m: StripMemory, x: number, goods: readonly Seen[]): void {
  const was = m.under;
  m.under = goods.map(({ good, at, half, wide }) => ({ good: good.id, rear: at.x - half - x, front: at.x + half - x, side: at.y, wide, high: good.size[2] }))
    .filter(({ front, rear, high }) => front > 0 && rear < reachOf(high));
  const off = was.find((u) => !m.under.some((n) => n.good === u.good));
  if (off) m.fell = { ...off, time: now.time };
}

/** Whether they hide what is behind them: they hang again, or something fills the mouth. */
export const closed = ({ under, fell }: StripMemory, time: number): boolean => under.length > 0 || !fell || time - fell.time > BACK;
