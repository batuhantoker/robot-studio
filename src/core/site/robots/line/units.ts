/** What is built on a line as arms see it: where each of it stands, may stand or goes by, and how near anything of them is to that. */
import { rodrigues } from '../../../math/linear/mat3';
import { type Transform, applyTransform, compose, identityTransform, invert } from '../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import type { Good } from '../../goods';
import { type Layout, end } from '../../layout';
import { builtAt } from '../../line/built';
import { type Rides, standing } from '../../line/places/rides';
import { RIDES, roomOf } from '../../line/places/size';
import { isWhole, productOf } from '../../products/all';
import type { Product } from '../../products/product';
import type { Plant } from '../../run/plant';
import type { Spot } from '../../types';
import type { Arm, Bar } from '../arm/types';
import type { JobSet } from '../fields';
import type { Held } from '../moves/held';
import { type Room, roomAt } from '../moves/room';

/** A bar is looked at every so far along it (m). */
const PIECE = 0.08;
/** Those at other places count when no more than this is between them and what an arm reaches (m). */
const BY = 0.2;
/** An arm is this far in a unit before it counts, as bars are wider than what they stand for (m). */
const DEEP = 0.03;

/** One that stands somewhere, or may: from its own frame to the stage. */
export interface Unit extends Transform {
  product: Product;
}

const unitAt = ({ x, y, yaw }: Spot, along: number, product: Product): Unit =>
  ({ ...compose({ R: rodrigues([0, 0, 1], yaw), p: [x, y, 0] }, { ...identityTransform(), p: [along, 0, RIDES] }), product });

/** From the stage to it. */
export const backOf = (unit: Unit): Unit => ({ ...invert(unit), product: unit.product });

/** Those that stand at each stop of a line. */
export const unitsAt = (at: Spot, stops: readonly number[], product: Product): Unit[] => stops.map((x) => unitAt(at, x, product));

const isNear = (x: number, y: number, product: Product, foot: Vec3, far: number): boolean => Math.hypot(x - foot[0], y - foot[1]) < far + roomOf(product).half + BY;

/** Those that may stand at other places than this, near to one that reaches so far from its foot. */
export function unitsNear(layout: Layout, on: string, foot: Vec3, far: number): Unit[] {
  return [...layout.items].flatMap(([id, { item: { at }, kind, it }]) => {
    if (id === on || !kind.stops) return [];
    const product = builtAt(layout, id);
    return unitsAt(at, kind.stops(it), product).filter(({ p: [x, y] }) => isNear(x, y, product, foot, far));
  });
}

/** Whether the one that went on from this place last is still on its way, and near to one that reaches so far from its foot. */
export function rollsBy(plant: Pick<Plant, 'goods' | 'layout' | 'memory' | 'poseOf'>, on: string, foot: Vec3, far: number): boolean {
  const [here, next] = [on, plant.layout.next.get(end(on, 'out'))?.item ?? ''].map((id) => plant.memory(id) as Rides | undefined);
  const ride = here?.rides.at(-2) ?? (next?.stands ? undefined : next?.rides.find((r) => !r.stop)), good = ride && plant.goods.get(ride.good);
  if (!good) return false;
  const { x, y } = plant.poseOf(good);
  return isNear(x, y, productOf(good.what), foot, far);
}

type Check = (p: Vec3, wide: number) => boolean;

function along({ from, to, wide }: Bar, isClear: Check): boolean {
  const way = sub(to, from), n = Math.max(1, Math.ceil(norm(way) / PIECE));
  for (let i = 0; i <= n; i++) if (!isClear(add(from, scale(way, i / n)), wide)) return false;
  return true;
}

/** First as one bar, and more closely only where that isn't clear. */
export const every = (bar: Bar, isClear: Check): boolean => along(bar, isClear) || (!!bar.fine && bar.fine().every((b) => along(b, isClear)));

/** Whether a bar is so far off a unit that nobody has to look where that has its panels. */
function isOff({ from, to, wide }: Bar, back: Unit, air: number): boolean {
  const a = applyTransform(back, from), b = applyTransform(back, to), far = wide + air, [lo, hi] = back.product.box;
  return a.some((v, k) => Math.max(v, b[k]) < lo[k] - far || Math.min(v, b[k]) > hi[k] + far);
}

/** Whether all of an arm has so much air to these units, each told by the way to it from the stage. */
export const keepsOff = (room: Room, backs: readonly Unit[], air: number): boolean => room.every((bar) => {
  const near = backs.filter((back) => !isOff(bar, back, air));
  return !near.length || every(bar, (p, wide) => near.every((back) => back.product.off(applyTransform(back, p)) > wide + air));
});

/** The unit that a robot is in, wherever that stands or goes just now. Its tool, and what that holds, may be in the one it works on. */
export function struckBy(plant: Pick<Plant, 'goods' | 'layout' | 'memory' | 'poseOf'>, { arm, q, held, set: { on } }: { arm: Arm; q: readonly number[]; held: Held | null; set: Pick<JobSet, 'on'> }): Good | undefined {
  const units = [...plant.goods.values()].filter((g) => isWhole(g.what)), room = units.length ? roomAt(arm, q, held) : [], own = plant.layout.items.get(on)?.kind.stops && standing(plant.memory(on) as Rides)?.good;
  return units.find((good) => !keepsOff(good.id === own ? arm.bars(q).filter((b) => !b.tool) : room, [backOf(unitAt(plant.poseOf(good), 0, productOf(good.what)))], -DEEP));
}
