/** What a robot does with goods: takes the one its gripper is at, and sets it down on whatever is below. */
import type { Vec3 } from '../../math/linear/vec';
import type { Good } from '../goods';
import { topOf, under } from '../solids';
import type { Pose } from '../types';
import type { Plant } from './plant';

/** From a point to the nearest place on a good (m); 0 inside it. */
export function away({ size: [l, w, h] }: Good, at: Pose, [x, y, z]: Vec3): number {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw), dx = x - at.x, dy = y - at.y;
  const out = (v: number, half: number) => Math.max(0, Math.abs(v) - half);
  return Math.hypot(out(c * dx + s * dy, l / 2), out(-s * dx + c * dy, w / 2), out(z - at.z - h / 2, h / 2));
}

/** The nearest good within `reach` of a point on the stage that nobody holds and its item lets go. */
export function goodNear(plant: Plant, p: Vec3, reach: number): Good | null {
  let best: Good | null = null, least = reach;
  for (const g of plant.goods.values()) {
    if (g.by || (g.on && !plant.turn(g.on)?.frees(g))) continue;
    const d = away(g, plant.poseOf(g), p);
    if (d <= least) [best, least] = [g, d];
  }
  return best;
}

export function take(plant: Plant, good: Good, robot: string): boolean {
  if (good.by || (good.on && !plant.turn(good.on)?.frees(good))) return false;
  plant.move(good, null, robot);
  return true;
}

/** Let go of a good at `at` on the stage: it lies on the highest top below it that has room, else on the floor. */
export function letGo(plant: Plant, good: Good, at: Pose): void {
  const below = [...plant.layout.items].flatMap(([id, { solids }]) => {
    const top = under(solids, at.x, at.y, at.z + 0.06, (s) => !!s.top);
    return top ? [{ id, z: topOf(top) }] : [];
  }).sort((a, b) => b.z - a.z);
  for (const { id, z } of below) if (plant.turn(id)?.layAt(good, { ...at, z })) return;
  plant.move(good, null);
  good.at = { x: at.x, y: at.y, z: 0, yaw: at.yaw };
}
