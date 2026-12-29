/** Draws the way round a sorter: its frame on legs, and the carriers that go along it, each with a belt of its own across. */
import * as THREE from 'three';
import { CARRIER } from '../../../../core/site/belts/sorter/drop';
import { type Plan, along } from '../../../../core/site/belts/sorter/oval';
import { LOOP, legsOn } from '../../../../core/site/belts/sorter/shape';
import { upon } from '../../../../core/site/frames';
import type { Pose } from '../../../../core/site/types';
import { PAINT, paint } from '../../paints';
import { bar, block, drum, merged, slab } from '../../shapes';
import { placed } from '../parts/guides';
import { oblong, swept } from '../parts/sweep';

/** So many pieces make a turn, and the frame's upper edge is so far below what it carries (m). */
const PIECES = 36, LOWER = 0.006;
/** The gap between the carriers and the frame, and the drum their belts turn round (m). */
const AIR = 0.008, NOSE = 0.018;

function way(plan: Plan, z: number): Pose[] {
  const { straight, length } = plan, turn = length / 2 - straight, at = (s: number): Pose => ({ ...along(plan, s), z });
  const half = (from: number) => [at(from), ...Array.from({ length: PIECES + 1 }, (_, i) => at(from + straight + (turn * Math.min(i, PIECES - 1e-6)) / PIECES))];
  return [...half(0), ...half(length / 2), at(0)];
}

export function drawTrack(group: THREE.Group, plan: Plan, height: number): void {
  const round = way(plan, height), { wide, deep } = LOOP, edge = CARRIER.wide / 2 + AIR;
  for (const s of [1, -1]) {
    const side = (from: number, low: number, to: number, high: number) => (s > 0 ? oblong(from, low, to, high) : oblong(-to, low, -from, high));
    swept(group, round, side(edge, -deep, wide / 2, -LOWER), PAINT.panel());
    swept(group, round, side(wide / 2, -0.075, wide / 2 + 0.002, -0.045), PAINT.blue());
    swept(group, round, side(wide / 2, -deep, wide / 2 + 0.004, -deep + 0.05), PAINT.trim());
    swept(group, round, side(0.2, -0.17, 0.26, -0.13), PAINT.steel());
  }
  swept(group, round, oblong(-edge, -deep, edge, -deep + 0.012), PAINT.trim());
  const stands = height - deep;
  for (const at of legsOn(plan)) {
    const leg = placed(group, upon(0, at.x, at.y, at.yaw));
    for (const s of [1, -1]) {
      block(leg, [0.06, 0.06, stands], PAINT.frame(), 0, s * 0.32);
      block(leg, [0.12, 0.12, 0.012], PAINT.frame(), 0, s * 0.32);
      drum(leg, 0.009, 0.03, PAINT.steel(), 0.042, s * 0.362, 0, 0.009, 8);
    }
    block(leg, [0.04, 0.6, 0.05], PAINT.frame(), 0, 0, 0.18);
    block(leg, [0.07, wide - 0.1, 0.04], PAINT.frame(), 0, 0, stands - 0.04);
  }
}

/** One carrier, the surface of its belt at z = 0, and behind it the plate that covers the gap to the next. */
export function drawCarrier(): THREE.Mesh {
  const g = new THREE.Group(), { long, wide } = CARRIER, belt = long - 0.05, rubber = paint('#33373c', 0.86);
  block(g, [belt, wide - 2 * NOSE, 2 * NOSE], rubber, 0, 0, -2 * NOSE);
  for (const s of [1, -1]) {
    bar(g, NOSE, rubber, [-belt / 2, s * (wide / 2 - NOSE), -NOSE], [belt / 2, s * (wide / 2 - NOSE), -NOSE], 12);
    block(g, [0.022, wide, 0.06], PAINT.alu(), s * (long / 2 - 0.011), 0, -0.063);
  }
  // A stripe across, so that it can be seen how they go.
  block(g, [0.008, wide - 0.05, 0.001], paint('#585e65', 0.8), 0, 0, 0);
  // Its far corners are cut off, or they would stick out of the frame in a turn.
  const [near, bent, far, half] = [-0.23, -0.42, -0.57, wide / 2 - 0.03];
  slab(g, [[near, -half], [near, half], [bent, half], [far, half - 0.06], [far, 0.06 - half], [bent, -half]], 0.012, paint('#8f979f', 0.55, 0.2), -0.033);
  block(g, [0.5, 0.42, 0.07], PAINT.trim(), 0, 0, -0.115);
  return merged(g).children[0] as THREE.Mesh;
}
