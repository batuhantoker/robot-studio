/**
 * The tool of the arm being steered: the limb that carries it, the joints and the orientation it keeps, and where a
 * joint pose puts it, in the robot's frame and in the world.
 */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import { type Mat3, matMul, matVec, rodrigues } from '../../../../core/math/linear/mat3';
import { applyTransform } from '../../../../core/math/linear/transform';
import { type Vec3, cross, dot, norm, normalize, scale, sub } from '../../../../core/math/linear/vec';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';

const DOWN: Vec3 = [0, 0, -1];

/** The rotation that takes the tool's approach axis straight down, the shortest way round. */
function pointedDown(R: Mat3, approach: Vec3): Mat3 {
  const d = normalize(matVec(R, approach)), axis = cross(d, DOWN), s = norm(axis);
  if (s > 1e-6) return matMul(rodrigues(scale(axis, 1 / s), Math.atan2(s, dot(d, DOWN))), R);
  return dot(d, DOWN) > 0 ? R : matMul(rodrigues([1, 0, 0], Math.PI), R);
}

export class ArmTool {
  /** The robot it is on; null while no arm is steered. */
  s: RobotSession | null = null;
  limb = 0;
  /** The working end, in the frame of the limb's tip. */
  point: Vec3 = [0, 0, 0];
  /** Joints that stay as they are while the tool moves. */
  held = new Set<number>();
  fingers: { at: number; shut: number; per: number }[] = [];
  length = 1;
  /** The orientation kept while the tool moves; null short of six joints. */
  hold: Mat3 | null = null;

  constructor(private readonly overlay: THREE.Object3D) {}

  get rig() {
    return this.s?.rigs[this.limb] ?? null;
  }

  /** Take up a limb of a robot from where it stands; `base` are the joints of its planar base. */
  seat(s: RobotSession, limb: number, q: number[], base: number[] | null): void {
    this.s = s;
    this.limb = limb;
    const l = s.limbs[this.limb], rig = this.rig, body = bodyFor(s);
    this.point = rig ? scale(rig.tool.approach, rig.tool.beyond) : [0, 0, 0];
    this.fingers = (rig?.fingers ?? []).map((g) => ({ ...g, at: s.qposAdr.indexOf(g.adr) })).filter((g) => g.at >= 0);
    const others = body.parts.filter((p) => p.kind === 'arm' && p.limb !== this.limb).flatMap((p) => s.limbs[p.limb].index);
    // The arrows drive the base, so jogging the tool leaves it where it stands.
    this.held = new Set([...others, ...this.fingers.map((g) => g.at), ...base ?? []]);
    const f = chainFrames(l.chain, limbQ(l, q));
    this.length = Math.max(0.05, [...f.origins, f.tip.p].slice(1).reduce((sum, p, i) => sum + norm(sub(p, f.origins[i])), 0));
    this.hold = l.index.filter((i) => !this.held.has(i)).length >= 6 ? f.tip.R : null;
  }

  /** Where a joint pose puts it, in the robot's frame. */
  at(q: number[]) {
    const l = this.s!.limbs[this.limb], T = chainFrames(l.chain, limbQ(l, q)).tip;
    return { p: applyTransform(T, this.point), R: T.R, T };
  }

  toWorld = (p: Vec3) => this.overlay.localToWorld(new THREE.Vector3(...p));

  toLocal(v: THREE.Vector3): Vec3 {
    const p = this.overlay.worldToLocal(v.clone());
    return [p.x, p.y, p.z];
  }

  /** A world direction in the robot's frame. */
  dirLocal(d: THREE.Vector3): Vec3 {
    return this.toLocal(d.clone().add(this.toWorld([0, 0, 0])));
  }

  /** Turn the tool to point straight down, where it holds an orientation. */
  pointDown(q: number[]): void {
    if (this.hold) this.hold = pointedDown(this.at(q).R, this.rig?.tool.approach ?? this.flangeAxis(q));
  }

  /** A bare flange faces along the last joint's axis, away from the wrist; CAD tip frames agree on nothing else. */
  private flangeAxis(q: number[]): Vec3 {
    const l = this.s!.limbs[this.limb], f = chainFrames(l.chain, limbQ(l, q)), k = f.axes.length - 1, R = f.tip.R;
    const a = dot(f.axes[k], sub(f.tip.p, f.origins[Math.max(k - 1, 0)])) < 0 ? scale(f.axes[k], -1) : f.axes[k];
    return [R[0] * a[0] + R[3] * a[1] + R[6] * a[2], R[1] * a[0] + R[4] * a[1] + R[7] * a[2], R[2] * a[0] + R[5] * a[1] + R[8] * a[2]];
  }
}
