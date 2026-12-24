/** A small humanoid made of numbers: legs, arms on a shared waist, a head and one finger. */
import { mergeLimbs } from '@/core/chain/limbs/types';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import type { Vec3 } from '@/core/math/linear/vec';
import type { MotionRobot } from '@/core/motion/types';
import { parseRobot } from '@/core/robot/schema/parse';

type Link = { name: string; axis: Vec3; offset: Vec3; limits?: [number, number] };
export const chain = (base: Vec3, links: Link[], tool: Vec3 = [0, 0, 0]) =>
  chainFromSpec(parseRobot({ units: 'SI', base, tool, links: links.map((l) => ({ mass: 0.4, limits: [-2.6, 2.6], ...l })) }));

const LEG: Link[] = [
  { name: 'hip_pitch', axis: [0, 1, 0], offset: [0, 0, 0] },
  { name: 'hip_roll', axis: [1, 0, 0], offset: [0, 0, 0] },
  { name: 'knee', axis: [0, 1, 0], offset: [0, 0, -0.42], limits: [0, 2.4] },
  { name: 'ankle', axis: [0, 1, 0], offset: [0, 0, -0.42] },
];
const leg = (side: number): Link[] => LEG.map((l) => ({ ...l, name: `${side > 0 ? 'left' : 'right'}_${l.name}` }));

// Arms hang straight with the elbow on its stop, from a waist yaw both share: the hard case for warm-started IK.
const arm = (side: number): Link[] => [
  { name: 'waist_yaw', axis: [0, 0, 1], offset: [0, 0, 0] },
  { name: 'shoulder_pitch', axis: [0, 1, 0], offset: [0, side * 0.18, 0.38] },
  { name: 'shoulder_roll', axis: [1, 0, 0], offset: [0, 0, 0], limits: side > 0 ? [0, 2.6] : [-2.6, 0] },
  { name: 'shoulder_yaw', axis: [0, 0, 1], offset: [0, 0, -0.14] },
  { name: 'elbow', axis: [0, 1, 0], offset: [0, 0, -0.14], limits: [-2.4, 0] },
];

/** Legs to the floor, two arms on a shared waist, a head on the same waist, and a fingertip branch off the right hand. */
export function humanoid(): { robot: MotionRobot; q0: number[] } {
  const parts = [
    { name: 'left_leg_ankle', chain: chain([0, 0.1, 0.9], leg(1), [0, 0, -0.04]), keys: leg(1).map((l) => l.name) },
    { name: 'right_leg_ankle', chain: chain([0, -0.1, 0.9], leg(-1), [0, 0, -0.04]), keys: leg(-1).map((l) => l.name) },
    { name: 'left_hand', chain: chain([0, 0, 0.95], arm(1), [0, 0, -0.24]), keys: arm(1).map((l) => (l.name === 'waist_yaw' ? l.name : `l_${l.name}`)) },
    { name: 'right_hand', chain: chain([0, 0, 0.95], arm(-1), [0, 0, -0.24]), keys: arm(-1).map((l) => (l.name === 'waist_yaw' ? l.name : `r_${l.name}`)) },
    { name: 'right_index_tip', chain: chain([0, 0, 0.95], [...arm(-1), { name: 'index', axis: [0, 1, 0], offset: [0, 0, -0.22] }], [0, 0, -0.05]),
      keys: [...arm(-1).map((l) => (l.name === 'waist_yaw' ? l.name : `r_${l.name}`)), 'r_index'] },
    { name: 'head_camera', chain: chain([0, 0, 0.95], [arm(1)[0], { name: 'neck', axis: [0, 1, 0], offset: [0, 0, 0.5] }, { name: 'nod', axis: [1, 0, 0], offset: [0, 0, 0.05] }], [0.05, 0, 0.1]),
      keys: ['waist_yaw', 'neck', 'nod'] },
  ];
  const { joints, limbs } = mergeLimbs(parts);
  const q0 = joints.map((j) => (j.name.endsWith('knee') ? 0.25 : j.name.endsWith('hip_pitch') ? -0.12 : j.name.endsWith('ankle') ? -0.13 : 0));
  return { robot: { joints, limbs }, q0 };
}
