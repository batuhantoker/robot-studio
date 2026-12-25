/** How far somebody has to step back from a thing to turn round with what they hold. */
import type { Vec3 } from '../../../math/linear/vec';
import { out } from '../../frames';
import type { Good } from '../../goods';
import { topOf } from '../../solids';
import type { Spot } from '../../types';
import { goodsNear, groundOf } from '../walk/others/crowd';
import { type Load, type Walker, spotOf } from '../walk/walker';
import { LEAST, fromSolid, roomAt, solidsNear } from '../ways/floor';
import { blocksIn, isFree } from './ahead';
import { NEAR, deepOf, heldAs, wideOf } from './load';

/** They step back this far at most, and hold it up to this much higher (m). */
const MOST = 1.05, HIGHER = [0, 0.15, 0.3];
/** What may ride on a conveyor is as high as this (m). */
const RIDES = 0.3;
const AIR = 0.02;

/** How much room round somebody's middle a full turn takes with something of that size (m); more when they turn it in their hands as well. */
export function swing(size: Vec3, yaw: number, turns = false): number {
  const { yaw: square } = heldAs(size, yaw);
  return (turns ? NEAR + Math.hypot(size[0], size[1]) : Math.hypot(NEAR + deepOf(size, square), wideOf(size, square) / 2)) + AIR;
}

/** Whether nothing between two heights is within `r` of a place. */
function isRound(now: Walker, { x, y }: Spot, r: number, low: number, high: number, but: string): boolean {
  for (const s of solidsNear(groundOf(now), x, y)) if (s.at.z < high && topOf(s) + (s.top ? RIDES : 0) > low && fromSolid(s, x, y) < r) return false;
  return goodsNear(now, x, y).every(({ good, at, size }) => good.id === but || at.z >= high || at.z + size[2] <= low || fromSolid({ part: 'good', shape: 'box', at, size }, x, y) >= r);
}

/** Whether somebody could turn all the way round where they are with what they hold at that height, whatever rides up to them. */
export const swingsAt = (now: Walker, { good, size, yaw }: Load, z: number): boolean => isRound(now, spotOf(now), swing(size, yaw), z, z + size[2], good);

/** How far behind a stand, at least `from`, and how much higher than usual in their hands, a good can be swung round freely, and goes `up` or down to where it gets over what is ahead; null when it can't. */
export function backFrom(now: Walker, item: string, stand: Spot, { id, size }: Pick<Good, 'id' | 'size'>, yaw: number, up: number, turns = false, from = 0): { back: number; high: number } | null {
  const r = swing(size, yaw, turns), { x, z, yaw: square } = heldAs(size, yaw), ground = groundOf(now), wide = wideOf(size, square), blocks = blocksIn(now, stand, item, [-wide / 2, wide / 2], id);
  const rises = (back: number, from: number) => isFree(blocks, x - back, Math.min(from, up), deepOf(size, square), Math.abs(from - up) + size[2]);
  for (const high of HIGHER) for (let back = from; back <= MOST; back += 0.06) {
    const at = out(stand, { x: -back, y: 0, yaw: 0 });
    if (back && roomAt(ground, at.x, at.y) < LEAST) break;
    if (isRound(now, at, r, z + high, z + high + size[2], id) && rises(back, z + high)) return { back, high };
  }
  return null;
}
