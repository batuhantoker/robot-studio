/** Where goods come to lie on an item: on a flat top, clear of what lies there already. */
import type { Good } from '../goods';
import type { Solid } from '../kind';
import { covers, overlap, topOf } from '../solids';
import type { Pose } from '../types';

/** Room left between goods that are set down (m). */
const APART = 0.01;
/** How far a good may be let go above or below a top and still come to lie on it (m). */
const REACH = 0.06;

const boxOf = ({ size }: Good, at: Pose): Solid => ({ part: 'good', shape: 'box', at, size: [size[0] + APART, size[1] + APART, size[2]] });

/** `solids` and `others` are the item's own, in its frame. */
export function layFlat(solids: readonly Solid[], others: readonly Good[], good: Good, at: Pose): Pose | null {
  const tops = solids.filter((s) => s.top && Math.abs(topOf(s) - at.z) <= REACH && covers(s, at.x, at.y));
  if (!tops.length) return null;
  const pose = { ...at, z: Math.max(...tops.map(topOf)), tilt: undefined };
  return others.some((o) => o.id !== good.id && overlap(boxOf(o, o.at), boxOf(good, pose)) > 0) ? null : pose;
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
