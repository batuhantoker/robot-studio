/** A made-up arm whose reach can be worked out by hand: its shoulder 0.4 m up, two links of 0.5 m, and a wrist that points 0.1 m of tool down. */
import type { Arm } from '@/core/build/search/ways';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import type { ChainJoint } from '@/core/chain/model/types';
import { identityTransform, translation } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';

const joint = (name: string, p: Vec3, axis: Vec3, limits: [number, number]): ChainJoint => ({ name, type: 'hinge', fixed: translation(p), axis, limits, q0: 0 });

interface Change {
  turn?: [number, number];
  /** 1, or -1 for a first joint that turns the other way round. */
  up?: number;
  /** [-1.7, 1.6] can't lean over backwards. */
  shoulder?: [number, number];
  elbow?: [number, number];
}

/** All in one line it lies level, ahead. The robot's first joint is a wheel, which is no business of the arm's. */
export function made({ turn = [-Math.PI, Math.PI], up = 1, shoulder = [-3.2, 3.2], elbow = [-3, 3] }: Change = {}): Arm {
  const joints = [joint('turn', [0, 0, 0.4], [0, 0, up], turn), joint('shoulder', [0, 0, 0], [0, 1, 0], shoulder), joint('elbow', [0.5, 0, 0], [0, 1, 0], elbow), joint('wrist', [0.5, 0, 0], [0, 1, 0], [-3, 3])];
  const wheel = joint('wheel', [0, 0, 0], [0, 1, 0], [-9, 9]);
  return {
    limb: { name: 'arm', index: [1, 2, 3, 4], chain: { name: 'arm', base: identityTransform(), joints, masses: [], gravity: [0, 0, -9.81], tip: { R: [0, 0, 1, 0, 1, 0, -1, 0, 0], p: [0.1, 0, 0] } } },
    joints: [wheel, ...joints], home: [0.7, 0, -0.8, 1.6, 0.7], reach: 1.1,
  };
}

/** The shoulder, the elbow, the wrist and the tool's end. */
export function points({ limb }: Arm, q: number[]): Vec3[] {
  const { origins, tip } = chainFrames(limb.chain, limbQ(limb, q));
  return [...origins.slice(1), tip.p];
}

/** How far out its tool gets at a height, pointing down. */
export const farthest = (z: number): number => Math.sqrt(1 - (z + 0.1 - 0.4) ** 2);

export function finish<T>(steps: Generator<void, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
