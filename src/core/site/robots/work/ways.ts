/** How a tool leaves a spot: straight up past what stands beside it, or out by the front where something is over it. */
import type { Vec3 } from '../../../math/linear/vec';
import { into, out } from '../../frames';
import { type Good, typeOf } from '../../goods';
import type { Solid } from '../../kind';
import type { Layout, Placed } from '../../layout';
import { overlap, topOf } from '../../solids';
import { isServed } from '../../trucks/served';
import type { Pose } from '../../types';

/** So far up at the least, and so far past what stands beside the good (m). */
const UP = 0.1, PAST = 0.08;
/** What is this near to a good on the floor plan stands beside it, and what is so near over it is in an arm's way (m). */
const BESIDE = 0.05, OVER = 1.2;
/** Under a roof it is lifted by so much and then goes level, on a way so wide, until it is this far outside (m). */
const LIFTS = [0.07, 0.04], WIDE = 0.3, AIR = 0.2;
const TOUCH = 1e-3;

/** What stands on the next pallet that a truck brings there, once this one is empty. */
export function nextOn(layout: Layout, id: string): Solid[] {
  const placed = layout.items.get(id);
  return placed?.kind.id === 'pallet' && isServed(layout) ? (placed.kind.stock?.(placed.it) ?? []).map(({ what, at, like }): Solid => ({ part: 'next', shape: 'box', at: out(placed.item.at, at), size: like?.size ?? typeOf(what).size })) : [];
}

/** The ways to try from the working end at `tip`, the best first, for a good at `at` on something with solids of its `own`; `all` are those round it, and `next` what will stand there later. All of it is on the stage. */
export function waysOut(placed: Placed | undefined, own: readonly Solid[], all: readonly Solid[], { size: [l, w] }: Good, at: Pose, [x, y, z]: Vec3, next: readonly Solid[] = []): Vec3[][] {
  const column: Solid = { part: 'way', shape: 'box', at, size: [l + 2 * BESIDE, w + 2 * BESIDE, OVER] }, meets = (s: Solid) => overlap(s, column) > TOUCH;
  const rise = Math.max(UP, ...[...all.filter((s) => s.at.z <= z && meets(s)), ...next].map(topOf).map((top) => top - at.z + PAST)), up: Vec3[] = [[x, y, z], [x, y, z + rise]];
  const stand = placed?.kind.stands?.(placed.it)[0];
  if (!placed || !stand) return [up];
  // Towards whoever works at it.
  const from = { x, y, yaw: out(placed.item.at, stand).yaw + Math.PI };
  const ahead = own.filter((s) => topOf(s) > at.z && s.at.z < z + OVER).flatMap(({ at: s, size: [a, b] }) => {
    const p = into(from, s), c = Math.abs(Math.cos(p.yaw)), n = Math.abs(Math.sin(p.yaw));
    return Math.abs(p.y) < (n * a + c * b + WIDE) / 2 ? [p.x + (c * a + n * b) / 2] : [];
  });
  const end = out(from, { x: AIR + Math.max(0, ...ahead), y: 0, yaw: 0 }), front = LIFTS.map((h): Vec3[] => [[x, y, z], [x, y, z + h], [end.x, end.y, z + h]]);
  return own.some((s) => s.at.z > z && meets(s)) ? [...front, up] : [up, ...front];
}
