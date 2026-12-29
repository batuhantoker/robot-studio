/** What is between somebody and what they reach for, seen from their side: what goes there has to pass over it or under it. */
import { across, flat, into } from '../../frames';
import type { Solid } from '../../kind';
import type { Pose, Spot } from '../../types';
import { goodsNear, groundOf } from '../walk/others/crowd';
import type { Walker } from '../walk/walker';
import { solidsNear } from '../ways/floor';
import { ridesTo } from './rides';

/** From and to ahead of them, and from and to in height (m). */
export interface Block {
  from: number;
  to: number;
  low: number;
  high: number;
}

/** Air left over and under things (m). */
const AIR = 0.012;
/** What only touches isn't in the way (m): from the side, and from above or below. */
const TOUCH = 0.0009, FLAT = 1e-5;

/** A strip ahead of a spot: from `right` to `left` of it. */
export type Strip = readonly [right: number, left: number];

/** What a solid takes up in there. */
function block(at: Spot, on: Pose, [l, w, h]: Solid['size'], round: boolean, [right, left]: Strip): Block | null {
  const p = into(at, on), c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw)), b = round ? l / 2 : (s * l + c * w) / 2;
  if (p.y - b >= left - TOUCH || p.y + b <= right + TOUCH) return null;
  // Of a round thing only the part that is in the strip.
  const a = round ? Math.sqrt(b ** 2 - Math.max(0, right - p.y, p.y - left) ** 2) : (c * l + s * w) / 2;
  return { from: p.x - a, to: p.x + a, low: on.z, high: on.z + h };
}

/** All there is in a strip ahead of a spot: things as they stand now, and the goods on them but for one, or none of them. What rides along a conveyor, or up to it from the one before, is also wherever it gets in `soon` seconds. */
export function blocksIn(now: Walker, at: Spot, item: string, strip: Strip, but: string | null, soon = 0): Block[] {
  const { layout } = now.around, x = at.x + 0.7 * Math.cos(at.yaw), y = at.y + 0.7 * Math.sin(at.yaw), all: Block[] = [], seen = across(flat(), at), [right, left] = strip;
  const add = (on: Pose, size: Solid['size'], round = false) => {
    // Most of it is beside the strip however it is turned.
    if (Math.abs(seen(on).y - (right + left) / 2) > (size[0] + size[1] + left - right) / 2) return;
    const b = block(at, on, size, round, strip);
    if (b) all.push(b);
  };
  for (const s of solidsNear(groundOf(now), x, y)) add(s.at, s.size, s.shape === 'drum');
  if (layout.items.get(item)?.solids.some((s) => s.moves)) for (const s of now.around.solids(item)) if (s.moves) add(s.at, s.size, s.shape === 'drum');
  const comes = layout.items.get(item)?.ports.length ? soon : 0;
  if (but !== null) for (const { good, at: on, size } of goodsNear(now, x, y)) if (good.id !== but) for (const p of ridesTo(now, good.on, on, comes)) add(p, size);
  return all;
}

/** The lowest place at or over `z` for something `h` high that is clear of all that is between `from` and `to`. */
export function clearOver(blocks: readonly Block[], from: number, to: number, z: number, h: number): number {
  let up = z;
  for (let again = true; again;) {
    again = false;
    for (const b of blocks) if (b.from < to - TOUCH && b.to > from + TOUCH && b.low < up + h + (up > z ? AIR : -FLAT) && b.high > up + (up > z ? -FLAT : FLAT)) {
      up = b.high + AIR;
      again = true;
    }
  }
  return up;
}

/** How far something can go on ahead, or back when `by` is below 0, before it meets a thing at that height (m). */
export function roomAhead(blocks: readonly Block[], from: number, to: number, z: number, h: number, by: number): number {
  let room = Math.abs(by);
  for (const b of blocks) if (b.low < z + h - FLAT && b.high > z + FLAT) {
    if (by > 0 && b.from >= to - TOUCH) room = Math.min(room, b.from - to);
    else if (by < 0 && b.to <= from + TOUCH) room = Math.min(room, from - b.to);
  }
  return Math.max(0, room);
}

/** Whether something that is `deep` and `h` high is clear of all of it at a place. */
export const isFree = (blocks: readonly Block[], x: number, z: number, deep: number, h: number): boolean => clearOver(blocks, x - deep / 2, x + deep / 2, z, h) <= z + 1e-6;

/** The highest top there is under it (m). */
export const topUnder = (blocks: readonly Block[], x: number, z: number, deep: number): number =>
  blocks.reduce((most, b) => (b.from < x + deep / 2 - TOUCH && b.to > x - deep / 2 + TOUCH && b.high <= z + FLAT ? Math.max(most, b.high) : most), 0);

/** All but what is right behind something at its own height, and may slide up to it. */
export const notBehind = (blocks: readonly Block[], x: number, z: number, h: number): Block[] => blocks.filter((b) => b.from < x || b.low >= z + h - FLAT || b.high <= z + FLAT);

/** The room over it, up to `most` (m). */
export const roomOver = (blocks: readonly Block[], x: number, z: number, deep: number, h: number, most = 9): number =>
  blocks.reduce((least, b) => (b.from < x + deep / 2 - TOUCH && b.to > x - deep / 2 + TOUCH && b.low >= z + h - FLAT ? Math.min(least, b.low - z - h) : least), most);
