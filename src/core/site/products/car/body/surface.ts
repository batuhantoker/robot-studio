/** The outside of the car as one smooth surface, of which every panel is a piece: so neighbours always meet. x forward, y left, z up. */
import type { Vec3 } from '../../../../math/linear/vec';
import { both, curve, ease, either } from './curve';

/** The wheels: how large, where their middles are, how much room the arches leave them, and how far their nuts are from the middle (m). */
export const WHEEL = { r: 0.31, wide: 0.2, z: 0.16, y: 0.752, front: 1.22, rear: -1.33, arch: 0.348, nuts: 0.045 };

/** Half as wide as the car is at its shoulder, and how high that runs. */
const wide = curve([-2.05, 0.79], [-1.75, 0.848], [-1.33, 0.872], [-0.9, 0.867], [-0.3, 0.858], [0.4, 0.857], [0.9, 0.863], [1.22, 0.867], [1.6, 0.848], [1.85, 0.812], [2.05, 0.77]);
const shoulder = curve([-2, 0.735], [-1.4, 0.72], [-0.5, 0.692], [0.4, 0.668], [1, 0.65], [1.5, 0.628], [2, 0.6]);
/** How far the flank lies in below the shoulder, over the height. */
const flank = curve([-0.05, -0.12], [0.05, -0.05], [0.14, -0.021], [0.25, -0.026], [0.38, -0.021], [0.52, -0.007], [0.67, 0], [0.9, 0.012]);
/** The bonnet's middle, and on under the windows. */
const deck = curve([-2, 0.89], [-1.5, 0.9], [-0.5, 0.885], [0.5, 0.87], [0.9, 0.855], [1.1, 0.832], [1.4, 0.786], [1.6, 0.742], [1.85, 0.662], [2.05, 0.575]);
/** The nose and the tail from the side: how far back of their foremost point, over the height. */
const nose = curve([-0.1, -0.12], [0.05, -0.04], [0.2, -0.008], [0.35, 0], [0.5, -0.02], [0.62, -0.055], [0.75, -0.12]);
const tail = curve([-0.1, -0.11], [0.05, -0.045], [0.25, -0.006], [0.42, 0], [0.5, -0.018], [0.6, -0.042], [0.75, -0.065], [0.9, -0.115], [1, -0.17]);
/** The cabin: half as wide as it is at 0.84, its roof, and its two windows from the side. */
const cabin = curve([-1.9, 0.712], [-1.5, 0.755], [-1, 0.783], [-0.3, 0.795], [0.5, 0.791], [1, 0.772]);
const roof = curve([-1.9, 1.19], [-1.5, 1.243], [-1, 1.285], [-0.5, 1.3], [-0.1, 1.288], [0.25, 1.255], [0.6, 1.19]);
const screen = curve([0, 1.35], [0.25, 1.243], [0.4, 1.17], [0.7, 1.015], [0.98, 0.852], [1.15, 0.752]);
const hatch = curve([0.6, 1.8], [0.74, 1.87], [0.86, 1.838], [1, 1.717], [1.2, 1.532], [1.25, 1.475]);

const flare = (x: number, z: number, at: number): number => {
  const far = (Math.hypot(x - at, z - WHEEL.z) - 0.365) / 0.075;
  return 0.015 * Math.exp(-far * far);
};

/** The lower body: flanks, bonnet, nose and tail. */
function hull(x: number, y: number, z: number): number {
  const w = wide(x) + flare(x, z, WHEEL.front) + flare(x, z, WHEEL.rear), up = z - shoulder(x), over = Math.max(up, 0);
  const side = both(y - w - flank(z + 0.67 - shoulder(x)), y - w + 0.22 * up + 1.3 * over * over, 0.03);
  const top = z - deck(x) + 0.1 * y * y, y2 = (y / 0.75) ** 2;
  const front = x - 2 - nose(z) + 0.15 * y2 + 0.08 * y2 * y2, back = -x - 2 - tail(z) + 0.075 * y2 + 0.045 * y2 * y2;
  return both(both(both(side, top, 0.07 + 0.05 * ease(0.7, 1.3, x)), front, 0.14), both(back, -z, 0.06), 0.11);
}

/** The cabin on top of it. */
function house(x: number, y: number, z: number): number {
  const up = z - 0.84, y2 = y * y, side = (y - cabin(x) + 0.42 * up + (up > 0 ? 0.35 : 8) * up * up) * 0.9;
  const top = z - roof(x) + 0.1 * y2 + 0.1 * y2 * y2, before = (z - screen(x + 0.3 * y2)) * 0.88, behind = (-x - hatch(z) + 0.19 * y2) * 0.74;
  return both(both(both(side, top, 0.1), before, 0.06), behind, 0.06);
}

/** Less than 0 inside; near the surface about how far off it is, and nowhere less than half of how far off its `BOX` is (m). */
export const outside = ([x, y, z]: Vec3): number => either(hull(x, Math.abs(y), z), house(x, Math.abs(y), z), 0.03 + 0.05 * ease(-1.1, -1.7, x) + 0.05 * ease(0.5, 0.8, x));

/** The box round it, to look at first: what is far off that needs no closer look. */
export const BOX: readonly [lo: Vec3, hi: Vec3] = [[-2, -0.9, 0], [2, 0.9, 1.3]];
