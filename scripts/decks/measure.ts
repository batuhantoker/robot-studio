/** The deck of a base as it stands at home: the flat top an arm can stand on, and how the robot stands under it. */
import { bodyFor } from '@/app/robots/body';
import type { RobotSession } from '@/app/robots/session';
import type { Deck } from '@/core/build/parts/types';
import type { Mat3 } from '@/core/math/linear/mat3';
import { type Transform, applyTransform, compose, invert, matToQuat, translation } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { type BodyInfo, readBodies } from '@/physics/extract/bodies';
import { arrays, state } from '@/physics/runtime/arrays';
import { type Area, type Search, flatOn } from './flat';
import corrections from './overrides.json';
import { contacts, volumeMiddle } from './standing';
import { boundsOf, surfaceOf, trianglesOf } from './surface';

/** A whole robot under this states no weights (kg). */
const WEIGHTLESS = 0.1;

/**
 * What had to be corrected by eye, and why: an arm's usual spot is ahead of `from` (m, in the robot's frame), take `flush` (m)
 * of unevenness for flat, or `skip` a base with no place for even a small arm.
 */
export const overrides: Record<string, Search & { skip?: boolean; why: string; source?: string }> = corrections;

const round = (v: number, digits = 4) => +v.toFixed(digits) || 0;
const middleOf = ({ x, y }: Area): [number, number] => [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2];

/** Null when nothing on its top is free, level and wide enough. */
export function deckOf(s: RobotSession): Deck | null {
  const h = s.handle, m = arrays(h.model), d = state(h.data), floor = s.assembly.floorZ, bodies = readBodies(h);
  const { xmat } = h.data as unknown as { xmat: Float64Array };
  (h.mj as unknown as { mj_comPos(model: unknown, data: unknown): void }).mj_comPos(h.model, h.data);
  const forward = bodyFor(s).forward, [c, n] = forward;
  // The robot's frame, x ahead and y to the left, in the world.
  const ahead: Transform = { R: [c, -n, 0, n, c, 0, 0, 0, 1], p: [0, 0, 0] };

  const fixed = (b: BodyInfo): boolean => b.id === 0 || (b.joints.every((j) => m.jnt_type[j] === 0) && fixed(bodies[b.parent]));
  const bodyNamed = (module: string) => bodies.find((b) => `body:${b.name}` === module) ?? bodies[0];
  const parts = trianglesOf(s.assembly.root, forward), top = surfaceOf(parts);
  const onTrunk = (module: string) => fixed(bodyNamed(module));
  const flat = flatOn(top, top.modules.map(onTrunk), overrides[s.id]);
  if (!flat) return null;

  const { lo, hi } = boundsOf(parts), mass = bodies.reduce((t, b) => t + b.mass, 0), { whole } = flat;
  const balance = mass > WEIGHTLESS ? applyTransform(invert(ahead), [d.subtree_com[0], d.subtree_com[1], d.subtree_com[2]]) : volumeMiddle(parts);
  const mid: Vec3 = [...middleOf(flat.spot), flat.z], middle = middleOf(whole).map((v, k) => round(v - mid[k])) as [number, number];
  const { id, name } = bodyNamed(flat.module);
  const body: Transform = { R: Array.from(xmat.subarray(9 * id, 9 * id + 9)) as Mat3, p: [d.xpos[3 * id], d.xpos[3 * id + 1], d.xpos[3 * id + 2]] };
  const seat = compose(invert(body), compose(ahead, translation(mid)));
  return {
    body: name,
    pos: seat.p.map((v) => round(v)) as Vec3,
    quat: matToQuat(seat.R).map((v) => round(v, 6)) as Deck['quat'],
    size: [round(whole.x[1] - whole.x[0]), round(whole.y[1] - whole.y[0])],
    ...(middle.some(Boolean) ? { middle } : {}),
    ...(flat.rails ? { rails: true } : {}),
    ...(s.category === 'legged' ? { legs: true } : {}),
    height: round(flat.z - floor),
    span: [round(hi[0] - mid[0]), round(mid[0] - lo[0]), round(hi[1] - mid[1]), round(mid[1] - lo[1])],
    stance: contacts(parts, floor, onTrunk).map(([x, y]) => [round(x - mid[0]), round(y - mid[1])]),
    com: [round(balance[0] - mid[0]), round(balance[1] - mid[1]), round(balance[2] - mid[2])],
  };
}
