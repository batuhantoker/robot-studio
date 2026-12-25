/** Grippers the catalog's arms already carry: the point between their jaws, and what their finger joints take for an opening. */
import * as THREE from 'three';
import type { Quat } from '../../../core/math/linear/transform';
import type { Named } from '../../../physics/model/attached';
import { JOINT, OBJ, arrays } from '../../../physics/runtime/arrays';
import type { GripControl } from '../../parts/effectors/types';
import type { EffectorRig } from '../types';
import type { ToolMount } from './mounts';

/** Openings between the pads (m) and the joint value each takes, straight between them. */
type Curve = [opening: number, value: number][];

export interface Finger {
  joint: string;
  at: Curve;
}

export interface OwnMount extends ToolMount {
  fingers: Finger[];
  /** An arm the manifest only lists through its fingers needs a chain of its own to the wrist. */
  joints?: string[];
}

/** A rig that moves model joints: a robot's own gripper. */
export interface DrivenRig extends EffectorRig {
  /** Joint values by qpos address that Pick & place starts from, where the robot's own home is stowed. */
  ready?: Map<number, number>;
}

export interface OwnTool {
  name: string;
  size: number;
  /** Pad opening range as far as the joints go, and what `GripControl` says of the rest (m). */
  grip: Pick<GripControl, 'min' | 'max' | 'deep' | 'still'>;
  mounts: OwnMount[];
  ready?: Record<string, number>;
}

// Tool frames: +z along the fingers, +x across the jaws, so an object's width lies between the pads.
const Z_TO_Y: Quat = [0.7071068, 0, 0, 0.7071068];
const X_FORWARD: Quat = [0.5, 0.5, 0.5, 0.5];
const both = (a: string, b: string, at: Curve, signB = 1): Finger[] => [{ joint: a, at }, { joint: b, at: at.map(([w, q]) => [w, signB * q]) }];
/** Sliding fingers: `shut` with the pads touching, and `per` metre of opening. */
const pair = (a: string, b: string, per: number, shut = 0, signB = 1): Finger[] => both(a, b, [[0, shut], [1, shut + per]], signB);

// Hinged fingers swing their pads on an arc. Measured on each drawn model with a block between the pads as Pick & place
// holds it, within 0.4 mm round the size they hold and 1 mm elsewhere; the last point is the joint's limit.
const OPEN_ARM: Curve = [[0, 0], [0.045, 0.243], [0.055, 0.289], [0.07, 0.562], [0.08, 0.7854]];
const EVERYDAY: Curve = [[0, 0.994], [0.035, 0.824], [0.042, 0.786], [0.05, 0.696], [0.06, 0.541], [0.076, 0.242], [0.083, 0.01]];
const NORI: Curve = [[0, 0], [0.006, 0.006], [0.04, 0.253], [0.045, 0.277], [0.055, 0.355], [0.06, 0.597], [0.075, 0.95], [0.083, 1.5708]];
// Its maker gives this one no limits.
const STRETCH: Curve = [[0, -0.005], [0.015, 0], [0.025, 0.027], [0.03, 0.052], [0.032, 0.08], [0.038, 0.11], [0.042, 0.126], [0.06, 0.181], [0.073, 0.239], [0.11, 0.469], [0.121, 0.5488]];
const REACHY: Curve = [[0, 0.035], [0.02, 0.508], [0.075, 1.698], [0.083, 2.27]];
const Z1: Curve = [[0, 0], [0.025, -0.335], [0.035, -0.483], [0.078, -1.346], [0.08, -1.5184]];
const SO101: Curve = [[0, -0.2], [0.03, 0.199], [0.035, 0.32], [0.065, 1.23], [0.078, 1.522], [0.08, 1.7453]];
// Shut, the thumb crosses over to the fingertips.
const STAR_THUMB: Curve = [[0, 0.89], [0.01, 0.759], [0.02, 0.721], [0.065, 0.593], [0.082, 0.538], [0.092, 0.396], [0.1, 0]];
const STAR_FINGERS: Curve = [[0, 0.865], [0.025, 0.916], [0.055, 0.69], [0.062, 0.604], [0.082, 0.252], [0.1, 0]];
const H2_THUMB: Curve = [[0, 0.72], [0.01, 0.549], [0.035, 0.443], [0.055, 0.351], [0.065, 0.3], [0.072, 0]];
const H2_FINGERS: Curve = [[0, 0.775], [0.03, 0.771], [0.042, 0.5], [0.052, 0.273], [0.058, 0.153], [0.065, 0.042], [0.072, 0]];

const openArm = (side: string, sign: number): Finger[] => both(`openarm_${side}_finger_joint1`, `openarm_${side}_finger_joint2`, OPEN_ARM.map(([w, q]) => [w, sign * q]));
const armJoints = (side: string) => [1, 2, 3, 4, 5, 6, 7].map((k) => `openarm_${side}_joint${k}`);
// A five-finger hand closes as one: every joint takes its share of the curl, the thumb's or the fingers'.
const curl = (at: Curve, joints: [string, number][]): Finger[] => joints.map(([joint, share]) => ({ joint, at: at.map(([w, c]) => [w, share * c]) }));
const starHand = (s: string) => [
  ...curl(STAR_THUMB, [[`${s}_hand_thumb_bend_joint`, 1.2], [`${s}_hand_thumb_rota_joint1`, 0.8], [`${s}_hand_thumb_rota_joint2`, 0.8]]),
  ...curl(STAR_FINGERS, ['index', 'mid', 'ring', 'pinky'].flatMap((f): [string, number][] => [[`${s}_hand_${f}_joint1`, 1.2], [`${s}_hand_${f}_joint2`, 1.2]])),
];
const h2Hand = (s: string) => [
  ...curl(H2_THUMB, [[`${s}_thumb_CMC_FE`, 1.2], [`${s}_thumb_MCP_FE`, 0.8], [`${s}_thumb_IP`, 0.8]]),
  ...curl(H2_FINGERS, ['index', 'middle', 'ring', 'pinky'].flatMap((f): [string, number][] => [[`${s}_${f}_MCP_FE`, 1], [`${s}_${f}_PIP`, 1], [`${s}_${f}_DIP`, 0.7]])),
];
// One motor swings the finger; its two links keep the pads upright.
const reachy = (p: string): Finger[] => [
  ['', 0, 1], ['_proximal', 0.554, -0.4688], ['_proximal_mimic', 0.554, -0.4688], ['_distal', -0.554, 0.4688], ['_distal_mimic', -0.554, 0.4688],
].map(([link, from, share]) => ({ joint: `${p}_hand_finger${link}`, at: REACHY.map(([w, q]) => [w, +from + +share * q]) }));
const h2Arm = (s: string) => ['waist_yaw_joint', 'waist_roll_joint', 'waist_pitch_joint', ...['shoulder_pitch', 'shoulder_roll', 'shoulder_yaw', 'elbow', 'wrist_roll', 'wrist_pitch', 'wrist_yaw'].map((j) => `${s}_${j}_joint`)];
const dex1 = (s: string) => pair(`${s}_dex1_finger_joint_1`, `${s}_dex1_finger_joint_2`, 0.5, 0.001);
const nori = (s: string) => both(`${s}_gripper_joint`, `${s}_gripper_idler_joint`, NORI, -1);
const aloha = (limb: number, side: string): OwnMount => ({
  limb, body: `${side}/gripper_link`, pos: [0.1461, 0, -0.0044], quat: X_FORWARD, fingers: pair(`${side}/left_finger`, `${side}/right_finger`, 0.5, 0.00785),
});

const TOOLS: Record<string, OwnTool> = {
  franka_panda: {
    name: 'Franka Hand', size: 0.053, grip: { min: 0, max: 0.08, deep: 0.044 },
    mounts: [{ limb: 0, body: 'hand', pos: [0, 0, 0.1123], quat: Z_TO_Y, fingers: pair('finger_joint1', 'finger_joint2', 0.5) }],
  },
  'armor-franka': {
    name: 'Franka Hand', size: 0.053, grip: { min: 0, max: 0.08, deep: 0.044 },
    mounts: [{ limb: 0, body: 'fr3_hand', pos: [0, 0, 0.1123], quat: Z_TO_Y, fingers: pair('fr3_finger_joint1', 'fr3_finger_joint2', 0.5) }],
  },
  trossen_vx300s: {
    name: 'ViperX gripper', size: 0.04, grip: { min: 0.015, max: 0.087, deep: 0.06 },
    mounts: [{ limb: 0, body: 'gripper_link', pos: [0.1365, 0, 0], quat: X_FORWARD, fingers: pair('left_finger', 'right_finger', 0.5, 0.0135, -1) }],
  },
  aloha: { name: 'ALOHA gripper', size: 0.04, grip: { min: 0, max: 0.066, deep: 0.087 }, mounts: [aloha(0, 'left'), aloha(1, 'right')] },
  'armor-agilex-piper': {
    name: 'PiPER gripper', size: 0.04, grip: { min: 0, max: 0.07, deep: 0.07 },
    mounts: [{ limb: 0, body: 'gripper_base', pos: [0, 0, 0.1358], quat: Z_TO_Y, fingers: pair('joint7', 'joint8', 0.5, 0, -1) }],
  },
  'armor-openarm': {
    name: 'OpenArm gripper', size: 0.053, grip: { min: 0, max: 0.08, deep: 0.052 },
    mounts: [
      { limb: 0, body: 'openarm_left_ee_base_link', pos: [-0.0014, 0, -0.165], quat: [0, 0.7071068, 0.7071068, 0], fingers: openArm('left', 1) },
      { limb: 5, body: 'openarm_right_ee_base_link', pos: [-0.0014, 0, -0.165], quat: [0, 0.7071068, 0.7071068, 0], fingers: openArm('right', -1), joints: armJoints('right') },
    ],
  },
  google_robot: {
    name: 'Everyday Robots gripper', size: 0.067, grip: { min: 0, max: 0.083, deep: 0.08 },
    mounts: [{ limb: 0, body: 'link_gripper', pos: [0, 0, 0.16], quat: Z_TO_Y, fingers: both('joint_finger_right', 'joint_finger_left', EVERYDAY) }],
  },
  'armor-hello-robot-stretch-3': {
    name: 'Stretch gripper', size: 0.053, grip: { min: 0, max: 0.121, deep: 0.13 },
    // Stowed, the wrist folds against the base; unfolding it in one straight move would touch.
    ready: { joint_lift: 0.441, joint_arm_l3: 0.069, joint_arm_l2: 0.069, joint_arm_l1: 0.069, joint_arm_l0: 0.069, joint_wrist_yaw: 0.375, joint_wrist_pitch: -1.57, joint_wrist_roll: 0.437 },
    mounts: [{ limb: 0, body: 'link_gripper_s3_body', pos: [0, 0, 0.235], quat: [1, 0, 0, 0], fingers: both('joint_gripper_finger_right', 'joint_gripper_finger_left', STRETCH) }],
  },
  'armor-nori-a3': {
    name: 'Nori gripper', size: 0.053, grip: { min: 0, max: 0.083, deep: 0.061 },
    mounts: [
      { limb: 0, body: 'left_wrist_roll_link', pos: [0.0025, 0.0065, -0.118], quat: [0, 1, 0, 0], fingers: nori('left') },
      { limb: 8, body: 'right_wrist_roll_link', pos: [0.0025, -0.0065, -0.118], quat: [0, 1, 0, 0], fingers: nori('right'), joints: ['lift_extension_joint', ...['shoulder_pitch', 'shoulder_roll', 'bicep_yaw', 'elbow_pitch', 'forearm_yaw', 'wrist_pitch', 'wrist_roll'].map((j) => `right_${j}_joint`)] },
    ],
  },
  'armor-reachy2': {
    name: 'Reachy gripper', size: 0.04, grip: { min: 0, max: 0.083, deep: 0.07 },
    mounts: [
      { limb: 0, body: 'l_hand_palm_link', pos: [-0.0102, 0, 0.16], quat: Z_TO_Y, fingers: reachy('l') },
      { limb: 8, body: 'r_hand_palm_link', pos: [-0.0102, 0, 0.16], quat: Z_TO_Y, fingers: reachy('r'), joints: ['tripod_joint', ...['shoulder_pitch', 'shoulder_roll', 'elbow_yaw', 'elbow_pitch', 'wrist_roll', 'wrist_pitch', 'wrist_yaw'].map((j) => `r_${j}`)] },
    ],
  },
  'armor-unitree-r1d': {
    name: 'Dex1 gripper', size: 0.04, grip: { min: 0, max: 0.08, deep: 0.071 },
    mounts: [
      { limb: 0, body: 'left_dex1_base_link', pos: [0.1433, 0, 0], quat: X_FORWARD, fingers: dex1('left') },
      { limb: 8, body: 'right_dex1_base_link', pos: [0.1433, 0, 0], quat: X_FORWARD, fingers: dex1('right'), joints: ['lift_stage1_joint', 'lift_stage2_joint', 'waist_yaw_joint', ...['shoulder_pitch', 'shoulder_roll', 'shoulder_yaw', 'elbow', 'wrist_roll', 'wrist_pitch', 'wrist_yaw'].map((j) => `right_${j}_joint`)] },
    ],
  },
  // Palm down over the part, the fingers on one side and the thumb on the other.
  'armor-star1': {
    name: 'five-finger hand', size: 0.08, grip: { min: 0, max: 0.1, deep: 0.073 },
    mounts: [
      { limb: 13, body: 'left_hand_link', pos: [0.0506, -0.1, -0.1121], quat: [0.210815, 0.210815, 0.67495, -0.67495], fingers: starHand('left') },
      { limb: 14, body: 'right_hand_link', pos: [0.0506, 0.1, -0.1121], quat: [0.210815, -0.210815, 0.67495, 0.67495], fingers: starHand('right') },
    ],
  },
  'armor-unitree-h2-plus': {
    name: 'five-finger hand', size: 0.067, grip: { min: 0, max: 0.072, deep: 0.053 },
    mounts: [
      { limb: 13, body: 'left_hand_C_MC', pos: [0.0675, -0.0577, 0.1285], quat: [0.344422, 0.617554, 0.344422, 0.617554], fingers: h2Hand('left'), joints: h2Arm('left') },
      { limb: 14, body: 'right_hand_C_MC', pos: [0.0675, 0.0577, 0.1285], quat: [-0.344422, 0.617554, -0.344422, 0.617554], fingers: h2Hand('right'), joints: h2Arm('right') },
    ],
  },
  // One moving jaw: the tool point is the middle of the hold, not of the opening.
  unitree_z1: {
    name: 'Z1 gripper', size: 0.04, grip: { min: 0, max: 0.08, deep: 0.054, still: -0.015 },
    mounts: [{ limb: 0, body: 'link06', pos: [0.19, 0, 0.006], quat: [0, 0.7071068, 0, 0.7071068], fingers: [{ joint: 'jointGripper', at: Z1 }] }],
  },
  so101: {
    name: 'SO-101 gripper', size: 0.04, grip: { min: 0.002, max: 0.08, deep: 0.059, still: -0.015 },
    mounts: [{ limb: 0, body: 'gripper', pos: [0.0071, -0.0002, -0.1], quat: [0, 1, 0, 0], fingers: [{ joint: 'gripper', at: SO101 }] }],
  },
};

export const ownTool = (id: string): OwnTool | null => TOOLS[id] ?? null;

/** Bolted-on tools that are not grippers: nothing fits beside them, and they cannot hold. */
const FIXED: Record<string, string> = { 'armor-tattotronix': 'tattoo machine' };

export const fixedTool = (id: string): string | null => FIXED[id] ?? null;

const { clamp } = THREE.MathUtils;

/** What a curve gives at `x`, and past its ends. */
function read(curve: Curve, x: number): number {
  const up = curve[curve.length - 1][0] > curve[0][0], k = curve.findIndex(([v], i) => i > 0 && (up ? x <= v : x >= v));
  const [[x0, y0], [x1, y1]] = k < 0 ? curve.slice(-2) : [curve[k - 1], curve[k]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/** Drives a gripper's joints through the session's `rest`, inside their limits. */
export function ownRig(own: OwnTool, m: OwnMount, h: Named, rest: Float64Array): DrivenRig {
  const a = arrays(h.model), adrOf = (joint: string) => a.jnt_qposadr[h.id(OBJ.joint, joint)], { min, max } = own.grip;
  const fingers = m.fingers.map(({ joint, at }) => {
    const j = h.id(OBJ.joint, joint), [lo, hi] = a.jnt_limited[j] ? [a.jnt_range[2 * j], a.jnt_range[2 * j + 1]] : [-Infinity, Infinity];
    return { at, adr: a.jnt_qposadr[j], lo, hi, swings: a.jnt_type[j] === JOINT.hinge };
  });
  const set = (gap: number) => fingers.forEach((f) => (rest[f.adr] = clamp(read(f.at, gap), f.lo, f.hi)));
  const home = clamp(read(fingers[0].at.map(([w, q]) => [q, w]), rest[fingers[0].adr]), min, max);
  return {
    group: new THREE.Group(), reach: 0, payload: null, kind: 'parallel', size: own.size, ready: own.ready && new Map(Object.entries(own.ready).map(([joint, q]) => [adrOf(joint), q])),
    grip: { ...own.grip, takes: 'sides', swings: fingers.some((f) => f.swings), rest: home, set }, tool: { approach: [0, 0, 1], side: [1, 0, 0], beyond: 0 },
  };
}
