/** Where a finger's tip really is, from the hand's own collision geometry. */
import { chainFrames } from '../../../../../core/chain/kinematics/frames';
import { type Limb, limbQ } from '../../../../../core/chain/limbs/types';
import { invert } from '../../../../../core/math/linear/transform';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { GEOM, OBJ, arrays } from '../../../../../physics/runtime/arrays';
import type { RobotSession } from '../../../../robots/session';
import { local, unit } from './vectors';

/**
 * A finger's tip as its collision geometry has it: the outermost collision geom on its last link (or a link fixed to
 * it), as a centre and radius in the last joint's frame, and the point beyond it along the finger.
 */
export function fingertip(s: RobotSession, l: Limb, q: number[]): { centre: Vec3; end: Vec3; radius: number } | null {
  const h = s.handle, m = arrays(h.model);
  const d = h.data as unknown as { geom_xpos: Float64Array };
  const joint = h.id(OBJ.joint, l.chain.joints[l.chain.joints.length - 1]?.name ?? '');
  if (joint < 0) return null;
  const body = m.jnt_bodyid[joint];
  // The last link and any links welded to it (no joints of their own), such as a separate fingertip body.
  const welded = (b: number): boolean => b === body || (m.body_jntnum[b] === 0 && b > 0 && welded(m.body_parentid[b]));
  const frame = chainFrames(l.chain, limbQ(l, q)).frames[l.chain.joints.length - 1];
  const back = invert(frame);
  const g = (h.model as unknown as { geom_contype: ArrayLike<number>; geom_conaffinity: ArrayLike<number>; geom_rbound: ArrayLike<number> });
  let best: { centre: Vec3; radius: number; reach: number } | null = null;
  for (let i = 0; i < m.ngeom; i++) {
    if (!welded(m.geom_bodyid[i]) || !(g.geom_contype[i] || g.geom_conaffinity[i])) continue;
    const c = local(back, [d.geom_xpos[3 * i], d.geom_xpos[3 * i + 1], d.geom_xpos[3 * i + 2]]);
    const size = [m.geom_size[3 * i], m.geom_size[3 * i + 1], m.geom_size[3 * i + 2]];
    const t = m.geom_type[i];
    const radius = t === GEOM.sphere || t === GEOM.capsule || t === GEOM.cylinder ? size[0]
      : t === GEOM.box || t === GEOM.ellipsoid ? Math.min(size[0], size[1]) : 0.6 * g.geom_rbound[i];
    const reach = Math.hypot(...c);
    if (!best || reach > best.reach) best = { centre: c, radius, reach };
  }
  if (!best) return null;
  const out = unit(best.centre);
  const end: Vec3 = [0, 1, 2].map((k) => best!.centre[k] + out[k] * best!.radius * 0.6) as Vec3;
  return { centre: best.centre, end, radius: Math.min(Math.max(best.radius, 0.005), 0.016) };
}
