/** The room a finger takes: its pad and links as points in the hand frame, each with the clearance it needs. */
import { chainFrames } from '../../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../../core/chain/limbs/types';
import { matVec, transpose } from '../../../../../core/math/linear/mat3';
import { type Transform, invert } from '../../../../../core/math/linear/transform';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import type { cubeBoxes } from '../../../../../core/rubik/script/cube-motion';
import type { HandRig, RigFinger } from '../rig/types';

type Obstacle = { p: Vec3; clear: number };
export type Box = ReturnType<typeof cubeBoxes>[number];

/** Signed distance from a point to a box (centre, rotation, half sizes). */
export function boxDistance(p: Vec3, b: Box): number {
  const d = [p[0] - b.c[0], p[1] - b.c[1], p[2] - b.c[2]];
  const q = [0, 1, 2].map((i) => Math.abs(b.R[i] * d[0] + b.R[3 + i] * d[1] + b.R[6 + i] * d[2]) - b.half[i]);
  const outside = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0));
  return outside + Math.min(Math.max(q[0], q[1], q[2]), 0);
}

export function fingerShapes(rig: HandRig) {
  const toHand = invert(rig.hand);
  const inHand = (palm: Transform, p: Vec3): Vec3 => {
    const local = matVec(transpose(palm.R), [p[0] - palm.p[0], p[1] - palm.p[1], p[2] - palm.p[2]]);
    const r = matVec(toHand.R, local);
    return [r[0] + toHand.p[0], r[1] + toHand.p[1], r[2] + toHand.p[2]];
  };

  /** Points along a finger in the hand frame with the clearance each needs; the first is the pad. */
  const points = (f: RigFinger, q: number[]): Obstacle[] => {
    const fr = chainFrames(f.limb.chain, limbQ(f.limb, q));
    const palm = rig.palmFrame(q);
    const pts: Obstacle[] = [{ p: inHand(palm, f.pad(fr)), clear: f.padRadius - 0.0015 * rig.scale }];
    pts.push({ p: inHand(palm, f.end(fr)), clear: f.padRadius - 0.002 * rig.scale });
    const joints = fr.origins.slice(f.knuckle).map((o) => inHand(palm, o));
    for (let i = 0; i + 1 < joints.length; i++) {
      for (const s of [0, 0.35, 0.7]) {
        const a = joints[i], b = joints[i + 1];
        pts.push({ p: [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s], clear: f.linkRadius });
      }
    }
    if (joints.length) pts.push({ p: joints[joints.length - 1], clear: f.linkRadius });
    return pts;
  };

  /** What a finger shows the others: its links, and the ends of its knuckle (the thumb's base ball). */
  const body = (f: RigFinger, q: number[]): Obstacle[] => {
    const fr = chainFrames(f.limb.chain, limbQ(f.limb, q));
    const palm = rig.palmFrame(q);
    const base = fr.frames[Math.max(f.knuckle - 1, 0)];
    const extra = f.role === 'thumb'
      ? [{ p: inHand(palm, fr.origins[Math.max(f.knuckle - 1, 0)]), clear: 1.35 * f.linkRadius }]
      : [-0.8, 0.8].map((x) => ({ p: inHand(palm, matVec(base.R, [x * f.linkRadius, 0, 0]).map((v, k) => v + base.p[k]) as Vec3), clear: 0.95 * f.linkRadius }));
    return [...points(f, q).slice(1), ...extra];
  };
  return { points, body };
}
