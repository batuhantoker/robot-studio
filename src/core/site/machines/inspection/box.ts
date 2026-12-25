/** The closed box of an inspection station: strips hang in its mouth, and behind them what was turned down falls out of sight. */
import { seen } from '../../belts/parts/joint';
import type { Ride } from '../../belts/parts/ride';
import { type StripMemory, brush, closed } from '../../belts/parts/strips';
import { into, upon } from '../../frames';
import type { Now } from '../../run/behaviour';
import type { Pose } from '../../types';
import { IN, LONG, OUT, mouthOf } from './size';

/** Parts slide down a steep slope in the box: m/s², and how far they go on into it for every metre that they fall. Chosen. */
const G = 7, SLIDES = 0.3;
const LOW = 0.02;

/** Where the strips hang, looking into the box; it stands to the right of the lane with `hand` 1, and to the left with -1. */
export const stripsAt = (width: number, hand: number): Pose => upon(0, OUT - LONG / 2, -hand * (mouthOf(width) + IN + 0.012), (-hand * Math.PI) / 2);

/** What isn't riding any more falls, until the strips hang before it again; then it is gone. */
export function fill(now: Now, m: StripMemory, rides: readonly Ride[], { width, height }: { width: number; height: number }, hand: number): void {
  const at = stripsAt(width, hand), goods = now.goods(), rests = goods.filter((g) => rides.some((r) => r.good === g.id));
  brush(now, m, 0, rests.map((g) => seen(g, into(at, g.at))));
  for (const g of goods) if (!rests.includes(g)) {
    if (closed(m, now.time)) now.drop(g);
    else {
      const z = Math.max(LOW, height - (G / 2) * (Math.sqrt((2 * Math.max(0, height - g.at.z)) / G) + now.dt) ** 2);
      Object.assign(g.at, { y: g.at.y - hand * SLIDES * (g.at.z - z), z });
    }
  }
}
