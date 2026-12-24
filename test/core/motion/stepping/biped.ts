/** A small biped, with a waist and two arms, for the stepping tests. */
import { mergeLimbs } from '@/core/chain/limbs/types';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import type { Vec3 } from '@/core/math/linear/vec';
import type { Footing, MotionRobot } from '@/core/motion/types';
import { parseRobot } from '@/core/robot/schema/parse';

type Link = { name: string; axis: Vec3; offset: Vec3; limits?: [number, number]; mass?: number };
const chain = (base: Vec3, links: Link[], tool: Vec3 = [0, 0, 0]) =>
  chainFromSpec(parseRobot({ units: 'SI', base, tool, links: links.map((l) => ({ mass: 1, limits: [-2.6, 2.6], ...l })) }));

const leg = (s: string, out = 0): Link[] => [
  { name: `${s}_hip_pitch`, axis: [0, 1, 0], offset: [0, out, 0] },
  { name: `${s}_hip_roll`, axis: [1, 0, 0], offset: [0, 0, 0] },
  { name: `${s}_hip_yaw`, axis: [0, 0, 1], offset: [0, 0, -0.3], mass: 2 },
  { name: `${s}_knee`, axis: [0, 1, 0], offset: [0, 0, -0.3], limits: [0, 2.6], mass: 1.5 },
  { name: `${s}_ankle_pitch`, axis: [0, 1, 0], offset: [0, 0, 0], limits: [-0.9, 0.5], mass: 0.2 },
  { name: `${s}_ankle_roll`, axis: [1, 0, 0], offset: [0, 0, -0.04], limits: [-0.3, 0.3], mass: 0.5 },
];

const arm = (s: string, side: number): Link[] => [
  { name: 'waist_yaw', axis: [0, 0, 1], offset: [0, side * 0.16, 0.4], mass: 12 },
  { name: `${s}_shoulder_pitch`, axis: [0, 1, 0], offset: [0, 0, 0], mass: 0.1 },
  { name: `${s}_shoulder_roll`, axis: [1, 0, 0], offset: [0, 0, 0], mass: 0.1 },
  { name: `${s}_shoulder_yaw`, axis: [0, 0, 1], offset: [0, 0, -0.2], mass: 0.8 },
  { name: `${s}_elbow`, axis: [0, 1, 0], offset: [0.2, 0, 0], limits: [-1, 2], mass: 0.6 },
];

export const SOLE: Vec3[] = [[-0.06, -0.035, 0], [0.13, -0.035, 0], [0.13, 0.035, 0], [-0.06, 0.035, 0]];

export function biped(splay = 0): { robot: MotionRobot; q0: number[]; footing: Footing; limbs: number[] } {
  const parts = [
    { name: 'left_ankle', chain: chain([0, 0.1, 0.7], leg('left', splay)), keys: leg('left').map((l) => l.name) },
    { name: 'right_ankle', chain: chain([0, -0.1, 0.7], leg('right', -splay)), keys: leg('right').map((l) => l.name) },
    { name: 'left_hand', chain: chain([0, 0, 0.75], arm('left', 1), [0.03, 0, 0]), keys: arm('left', 1).map((l) => l.name) },
    { name: 'right_hand', chain: chain([0, 0, 0.75], arm('right', -1), [0.03, 0, 0]), keys: arm('right', -1).map((l) => l.name) },
  ];
  const { joints, limbs } = mergeLimbs(parts);
  const robot = { joints, limbs };
  const q0 = joints.map(() => 0);
  const feet = new Map([[0, { sole: SOLE, up: [0, 0, 1] as Vec3 }], [1, { sole: SOLE, up: [0, 0, 1] as Vec3 }]]);
  return { robot, q0, footing: { floor: 0.06, feet }, limbs: [0, 1] };
}
