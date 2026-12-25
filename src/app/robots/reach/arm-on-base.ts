/** The arm of a built robot as the search for its reach takes it: the chain to its tool's end, and what stops it at a pose. */
import { ARM } from '../../../cad/assembly/mjcf/attach';
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { ownTool } from '../../../cad/assembly/mjcf/own-tools';
import type { Standing } from '../../../core/build/search/reach';
import type { Stop } from '../../../core/build/search/sides';
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { type Limb, limbQ } from '../../../core/chain/limbs/types';
import { type Transform, compose, invert, quatToMat } from '../../../core/math/linear/transform';
import { type Vec3, scale } from '../../../core/math/linear/vec';
import { FLOOR } from '../../../physics/collision/checker';
import { followersOf } from '../../../physics/model/followers';
import { OBJ, arrays } from '../../../physics/runtime/arrays';
import type { RobotSession } from '../session';

/** `id` is the arm's in the library, and `reach` how far it stretches out (m). Null for an arm the search can't move: one with a linkage that doesn't simply follow. */
export function armOnBase(s: RobotSession, id: string, reach: number): Standing | null {
  const { collision, handle: h, home } = s, { chain, index, ...limb } = s.limbs[s.defaultFocus], m = arrays(h.model), n = index.length;
  if (!collision || limb.role !== 'arm') return null;
  const at = (adr: number) => s.qposAdr.indexOf(adr);
  const linked = followersOf(h, []).map((f) => ({ ...f, joint: at(f.adr), by: at(f.lead) })).filter((f) => index.includes(f.joint) && index.includes(f.by));
  if (linked.some(({ coef: [c0, sign, ...rest], at0, lead0 }) => Math.abs(sign) !== 1 || c0 || at0 || lead0 || rest.some(Boolean))) return null;
  const leader = (i: number) => linked.find((f) => f.joint === i);
  const whole = (q: number[]) => {
    const all = [...q];
    linked.forEach((f) => (all[f.joint] = f.coef[1] * q[f.by]));
    return all;
  };

  const placed = (body: string): Transform => {
    const b = h.id(OBJ.body, ARM + body), { xpos, xquat } = collision.frames(home);
    return { R: quatToMat([xquat[4 * b], xquat[4 * b + 1], xquat[4 * b + 2], xquat[4 * b + 3]]), p: [xpos[3 * b], xpos[3 * b + 1], xpos[3 * b + 2]] };
  };
  // A bare arm's chain ends at its flange, but turned as the last link is and not the way the flange looks.
  const own = ownTool(id), flange = own || s.fitted ? undefined : armFit(id)?.mounts[0], mount = own?.mounts[0] ?? flange;
  const last = chainFrames(chain, limbQ({ chain, index, ...limb }, home)).frames[n - 1];
  const tip = mount ? compose(compose(invert(last), placed(mount.body)), { R: quatToMat(mount.quat), p: [...mount.pos] as Vec3 }) : chain.tip;
  const arm: Limb = {
    ...limb, index: index.map((i) => leader(i)?.by ?? i),
    chain: { ...chain, tip, joints: chain.joints.map((j, k) => ({ ...j, axis: scale(j.axis, leader(index[k])?.coef[1] ?? 1) })) },
  };

  /** How many of the arm's joints move each geom; -1 for the base's. */
  const moved = Array.from({ length: m.ngeom }, (_, g) => {
    let joints = 0, mounted = false;
    for (let b = m.geom_bodyid[g]; b > 0; b = m.body_parentid[b]) {
      mounted ||= h.name(OBJ.body, b).startsWith(ARM);
      for (let j = 0; j < m.body_jntnum[b]; j++) joints = Math.max(joints, 1 + index.indexOf(at(m.jnt_qposadr[m.body_jntadr[b] + j])));
    }
    return mounted ? joints : -1;
  });
  const end = moved.flatMap((k, g) => (k === n && (m.geom_contype[g] || m.geom_conaffinity[g]) ? [g] : []));

  return {
    arm: { limb: arm, joints: s.joints, home, reach },
    floor: s.assembly.floorZ,
    stops(q) {
      let by: Stop | null = null;
      collision.eachTouch(whole(q), (a, b) => {
        // Without a tool the wrist's housing often meets the floor before the flange does, which says nothing about its reach with one.
        if (b === FLOOR && flange && moved[a] >= n - 1) return false;
        const least = b === FLOOR ? moved[a] : Math.min(moved[a], moved[b]);
        if (least > 0) by = 'arm';
        else if (by !== 'foot') by = least ? 'base' : 'foot';
        return by === 'arm';
      });
      return by;
    },
    dip: (q) => (flange || !end.length ? 0 : Math.max(0, chainFrames(arm.chain, limbQ(arm, q)).tip.p[2] - collision.lowest(whole(q), end))),
  };
}
