/** What stays put when an arm moves: where it stands, what that covers, and how high it swings from. */
import { pose, syncModel } from '@/app/robots/session';
import { lowestZ, solids, vertexArray } from '@/cad/common/lowest';
import type { Seat } from '@/core/build/parts/types';
import { type Transform, applyTransform, invert, matToQuat } from '@/core/math/linear/transform';
import { type Vec3, cross, dot, norm, normalize, scale, sub } from '@/core/math/linear/vec';
import { OBJ, arrays } from '@/physics/runtime/arrays';
import { type Arm, jointsAt } from './arm';

export interface Stand {
  /** The foot in the arm's own world. */
  frame: Transform;
  /** Half the width of the plate that stands on the deck, its narrower way (m). A connector behind may hang over the edge, so the farthest point would ask for too much deck. */
  radius: number;
  shoulder: number;
}

/** Below this much of upright an axis counts as level. */
const LEVEL = 0.3;
/** What the casting covers up to here above its underside is its plate (m). */
const PLATE = 0.03;

export function eachPoint(arm: Arm, body: number, fn: (x: number, y: number, z: number) => void): void {
  for (const { mesh } of solids(arm.s.assembly.root.children[body])) {
    const { array: a, stride, offset, count } = vertexArray(mesh), e = mesh.matrixWorld.elements;
    for (let i = 0, k = offset; i < count; i++, k += stride) {
      const [x, y, z] = [a[k], a[k + 1], a[k + 2]];
      fn(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    }
  }
}

/** Poses what is drawn, for `eachPoint`. */
export function draw(arm: Arm, q: number[]): void {
  pose(arm.s, arm.whole(q), 0);
  arm.s.assembly.root.updateMatrixWorld(true);
}

/** The bodies by how many joints move them: none its casting, one its turret, more what swings. */
export function bodiesOf({ s }: Arm): { still: number[]; turret: number[]; swinging: number[] } {
  const m = arrays(s.handle.model), joints = [0], by = (test: (n: number) => boolean) => joints.flatMap((n, b) => (test(n) ? [b] : []));
  for (let b = 1; b < m.nbody; b++) joints[b] = joints[m.body_parentid[b]] + m.body_jntnum[b];
  return { still: by((n) => n === 0), turret: by((n) => n === 1), swinging: by((n) => n > 1) };
}

/** How far above the deck the lowest part is that a pose can bring down to it (m). */
export function lowestSwinging(arm: Arm, { frame }: Stand, q: number[]): number {
  draw(arm, q);
  return lowestZ(bodiesOf(arm).swinging.flatMap((b) => solids(arm.s.assembly.root.children[b])).sort((a, b) => a.bound - b.bound)) - frame.p[2];
}

/** The first body, from which the whole arm hangs. */
export function rootOf({ id, s }: Arm): string {
  const h = s.handle, m = arrays(h.model);
  const roots = Array.from({ length: m.nbody - 1 }, (_, i) => i + 1).filter((b) => m.body_parentid[b] === 0);
  if (roots.length !== 1) throw new Error(`${id} hangs from ${roots.length} bodies, so no single one can be attached`);
  return h.name(OBJ.body, roots[0]);
}

/** An arm standing up straighter than this (level over upright) doesn't face anywhere by its tool. */
const UPRIGHT = 0.15;

/** Ahead at `q`: level and along the plane the arm bends in, on the side of its tool. A wrist may sit beside that plane, so a line to the tool would set the casting askew. */
function ahead(arm: Arm, q: number[], plate: Vec3[]): Vec3 {
  const f = jointsAt(arm, q), k = f.axes.findIndex((a) => Math.abs(a[2]) < LEVEL), [x, y, z] = sub(f.tip.p, f.origins[Math.max(k, 0)]);
  const flat: Vec3 = [x, y, 0], along = normalize(k >= 0 ? cross(f.axes[k], [0, 0, 1]) : norm(flat) > 0.01 ? flat : [1, 0, 0]), way = dot(along, flat);
  // Its connectors are behind, so upright it faces where the plate sticks out less.
  const [lo, hi] = spanOf(plate, along), side = Math.abs(way) > UPRIGHT * Math.abs(z) ? way : 1e-3 - (lo + hi);
  return scale(along, side < 0 ? -1 : 1);
}

const spanOf = (points: Vec3[], u: Vec3): [number, number] =>
  points.reduce(([lo, hi], p): [number, number] => [Math.min(lo, dot(p, u)), Math.max(hi, dot(p, u))], [Infinity, -Infinity]);

/** How high the arm swings from: its first level joint, or the middle of a SCARA's first link. */
function shoulderZ(arm: Arm, q: number[], turret: number[]): number {
  const f = jointsAt(arm, q), k = f.axes.findIndex((a) => Math.abs(a[2]) < LEVEL);
  if (k >= 0) return f.origins[k][2];
  let lo = Infinity, hi = -Infinity;
  eachPoint(arm, turret[0], (_x, _y, z) => ([lo, hi] = [Math.min(lo, z), Math.max(hi, z)]));
  return (lo + hi) / 2;
}

/** Where the arm stands, facing the way it does at `home`. The foot's middle is where its first joint's upright axis meets the underside. */
export function standOf(arm: Arm, home: number[]): Stand {
  const { still, turret } = bodiesOf(arm), first = jointsAt(arm, home), [x0, y0] = first.origins[0];
  if (Math.abs(first.axes[0][2]) < 1 - 1e-4) throw new Error(`${arm.id} does not turn about an upright axis`);
  draw(arm, home);
  let low = Infinity;
  for (const b of still) eachPoint(arm, b, (_x, _y, z) => (low = Math.min(low, z)));
  const plate: Vec3[] = [];
  for (const b of still) eachPoint(arm, b, (x, y, z) => void (z < low + PLATE && plate.push([x - x0, y - y0, 0])));
  const front = ahead(arm, home, plate), [c, s] = front;
  const [along, across] = [front, [-s, c, 0] as Vec3].map((u) => spanOf(plate, u)).map(([lo, hi]) => hi - lo);
  return { frame: { R: [c, -s, 0, s, c, 0, 0, 0, 1], p: [x0, y0, low] }, radius: Math.min(along, across) / 2, shoulder: shoulderZ(arm, home, turret) - low };
}

/** How far the casting pulls the whole arm's balance point from the foot's axis, ahead and to the left: its connectors weigh behind it, and it stays when the arm turns. */
export function castOf(arm: Arm, { frame }: Stand, q: number[]): [number, number] {
  syncModel(arm.s, arm.whole(q));
  const { still } = bodiesOf(arm), { model, data } = arm.s.handle, { xipos } = data as unknown as { xipos: ArrayLike<number> }, m = arrays(model), sum = [0, 0];
  let kg = 0;
  for (let b = 1; b < m.nbody; b++) {
    kg += m.body_mass[b];
    if (!still.includes(b)) continue;
    const at = applyTransform(invert(frame), [0, 1, 2].map((k) => xipos[3 * b + k]) as Vec3);
    sum.forEach((_, k) => (sum[k] += m.body_mass[b] * at[k]));
  }
  return [sum[0] / kg, sum[1] / kg];
}

/** How far round its first joint takes the arm from `stretched` out ahead, to the right and to the left (rad); undefined when all the way. At home a SCARA's elbow is bent, and that joint points elsewhere. */
export function turnsOf(arm: Arm, stretched: number[]): [number, number] | undefined {
  const { limits: [least, most], continuous } = arm.joints[0], up = jointsAt(arm, stretched).axes[0][2] > 0, [q] = stretched;
  if (continuous || most - least > 2 * Math.PI - 0.02) return undefined;
  return up ? [least - q, most - q] : [q - most, q - least];
}

/** The foot as the table states it: in the arm's own world, since `<attach>` keeps the pose its first body has there. */
export const seatOf = (arm: Arm, { frame }: Stand): Seat => ({ body: rootOf(arm), pos: frame.p, quat: matToQuat(frame.R) });
