/** Where goods come to lie on an item: on a flat top, clear of the rest of it and of what lies there already. */
import type { Good } from '../goods';
import type { Solid } from '../kind';
import { covers, overlap, topOf } from '../solids';
import type { Pose } from '../types';

/** How far from where it is let go a good may come to lie (m, rad): any further, it would be seen to jump. It falls a little more, for fingers round its foot get no lower over a vice. */
export const SLIP = { by: 0.03, drop: 0.045, turn: 0.3 };
/** Room left between goods that are set down (m). */
const APART = 0.01;
/** Closer than this is touching (m). */
const TOUCH = 1e-6;

/** A good as a solid, with some air round it. */
export const boxOf = ({ size: [l, w, h] }: Good, at: Pose, air = 0): Solid => ({ part: 'good', shape: 'box', at, size: [l + air, w + air, h] });

/** Whether a good at `at` stands clear of these solids and goods, all in one frame. */
export const isClear = (solids: readonly Solid[], others: readonly Good[], good: Good, at: Pose): boolean =>
  !solids.some((s) => overlap(s, boxOf(good, at)) > TOUCH) && !others.some((o) => o.id !== good.id && overlap(boxOf(o, o.at, APART), boxOf(good, at, APART)) > TOUCH);

/** `solids` and `others` are the item's own, in its frame. */
export function layFlat(solids: readonly Solid[], others: readonly Good[], good: Good, { x, y, z, yaw }: Pose): Pose | null {
  const tops = solids.filter((s) => s.top && Math.abs(topOf(s) - z) <= SLIP.by && covers(s, x, y));
  const pose = { x, y, z: Math.max(...tops.map(topOf)), yaw };
  return tops.length && isClear(solids, others, good, pose) ? pose : null;
}

/** Where a good lies on after the shape under it has changed: on the top that is now nearest below or above it, if any. */
export function layAgain(solids: readonly Solid[], others: readonly Good[], good: Good): Pose | null {
  const { x, y, z, yaw } = good.at, off = (s: Solid) => Math.abs(topOf(s) - z), [top] = solids.filter((s) => s.top && covers(s, x, y)).sort((a, b) => off(a) - off(b));
  return top ? layFlat(solids, others, good, { x, y, z: topOf(top), yaw }) : null;
}

/** Places on the tops in rows, for a kind that doesn't say where goods go. */
export function rows(solids: readonly Solid[], { size: [l, w] }: Good): Pose[] {
  return solids.filter((s) => s.top && s.shape === 'box').flatMap((s) => {
    const nx = Math.floor(s.size[0] / (l + 0.05)), ny = Math.floor(s.size[1] / (w + 0.05)), c = Math.cos(s.at.yaw), n = Math.sin(s.at.yaw);
    return Array.from({ length: Math.max(0, nx * ny) }, (_, k) => {
      const x = ((k % nx) - (nx - 1) / 2) * (l + 0.05), y = (Math.floor(k / nx) - (ny - 1) / 2) * (w + 0.05);
      return { x: s.at.x + c * x - n * y, y: s.at.y + n * x + c * y, z: topOf(s), yaw: s.at.yaw };
    });
  });
}
