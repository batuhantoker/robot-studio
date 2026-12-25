/** What a robot does with goods: takes the one its gripper is at, and sets it down on what is right below. */
import type { Vec3 } from '../../math/linear/vec';
import type { Good } from '../goods';
import type { Pose } from '../types';
import { SLIP, isClear } from './lay';
import type { Plant } from './plant';

/** From a point to the nearest place on a good (m); 0 inside it. */
export function away({ size: [l, w, h] }: Good, at: Pose, [x, y, z]: Vec3): number {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw), dx = x - at.x, dy = y - at.y;
  const out = (v: number, half: number) => Math.max(0, Math.abs(v) - half);
  const r = at.roll ?? 0, v = c * dy - s * dx, up = z - at.z;
  return Math.hypot(out(c * dx + s * dy, l / 2), out(Math.cos(r) * v + Math.sin(r) * up, w / 2), out(Math.cos(r) * up - Math.sin(r) * v - h / 2, h / 2));
}

/** The nearest good within `reach` of a point on the stage that can be taken. */
export function goodNear(plant: Plant, p: Vec3, reach: number): Good | null {
  let best: Good | null = null, least = reach;
  for (const g of plant.goods.values()) {
    const d = away(g, plant.poseOf(g), p);
    if (d <= least && plant.free(g)) [best, least] = [g, d];
  }
  return best;
}

export const take = (plant: Plant, good: Good, robot: string): boolean => plant.take(good, null, robot);

/** Let go of a good at `at` on the stage, one of the `places` on an item or right above the floor. False where it can't lie there: it stays in hand. */
export function letGo(plant: Plant, good: Good, at: Pose): boolean {
  const { items } = plant.layout;
  if ([...items.keys()].some((id) => plant.put(good, id, at))) return true;
  const floor = { x: at.x, y: at.y, z: 0, yaw: at.yaw }, lying = [...plant.goods.values()].filter((g) => !g.on && !g.by);
  if (at.z > SLIP.by || !isClear([...items.values()].flatMap((i) => i.solids), lying, good, floor)) return false;
  plant.move(good, null);
  good.at = floor;
  return true;
}
