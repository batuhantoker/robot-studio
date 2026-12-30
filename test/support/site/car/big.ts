/** An arm that is large enough for a car, with a spot welding gun, a tool that goes all over things or one that holds panels, for tests that load no robot: its joints are as far apart as in those that weld cars. */
import { chainFrames } from '@/core/chain/kinematics/frames';
import type { Chain } from '@/core/chain/model/types';
import { rodrigues } from '@/core/math/linear/mat3';
import { applyTransform, identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { othersOf, readied } from '@/core/site/robots/arm/ready';
import type { Arm, Grip } from '@/core/site/robots/arm/types';
import { endOf } from '@/core/site/robots/arm/upright';
import { overlap } from '@/core/site/solids';
import type { Covers } from '@/core/site/surface/finishes';
import type { Spot } from '@/core/site/types';

const I = identityTransform(), DEG = Math.PI / 180;
/** How thick it is all along, and how far the gun opens (m). */
const WIDE = 0.12, OPEN = 0.06;
/** Six cups on springs, as on the panel gripper of such an arm. */
export const CUPS: Grip = { min: 0, max: 0.12, takes: 'top', cups: [-1, 1].flatMap((j) => [-1, 0, 1].map((i): [number, number, number] => [0.324 * i, 0.12 * j, 0.048])), gives: 0.054 };
/** Three jaws with nut runners between them, for wheels. */
export const JAWS: Grip = { min: 0.62, max: 0.636, takes: 'three', deep: 0.105, bolts: true };

/** Where each joint is from the one before (m), what it turns about, and how far (degrees). */
const JOINTS: [at: Vec3, axis: Vec3, least: number, most: number][] = [
  [[0, 0, 0.67], [0, 0, 1], -185, 185], [[0.312, 0, 0], [0, 1, 0], -60, 76], [[0, 0, 1.075], [0, -1, 0], -79, 180],
  [[0, 0, 0.225], [-1, 0, 0], -360, 360], [[1.28, 0, 0], [0, -1, 0], -125, 125], [[0, 0, 0], [-1, 0, 0], -360, 360],
];
/** How fast they are (degrees a second). */
const FAST = [130, 115, 125, 180, 180, 260];

export const BIG: Chain = {
  name: 'big', base: I, tip: { ...I, p: [0.215, 0, 0] }, masses: [], gravity: [0, 0, -9.81],
  joints: JOINTS.map(([p, axis, lo, hi], i) => ({ name: `J${i + 1}`, type: 'hinge', fixed: { ...I, p }, axis, limits: [lo * DEG, hi * DEG], q0: 0 })),
};

/** `up` on a stand (m); with a gun that welds unless it `covers` things or has a `grip`. */
export function bigArm({ x, y, yaw }: Spot, up = 0, covers?: Covers, grip?: Grip): Arm {
  const tool = { approach: [1, 0, 0] as Vec3, side: [0, 0, 1] as Vec3, beyond: covers ? 0.3 : grip ? 0.37 : 0.45 }, base = { R: rodrigues([0, 0, 1], yaw), p: [x, y, up] as Vec3 };
  const joints = (q: readonly number[]): Vec3[] => [...chainFrames(BIG, q).origins.slice(1), endOf(arm, q).p].map((p) => applyTransform(arm.base, p));
  const arm: Arm = {
    chain: BIG, tool, grip: grip ?? { min: 0, max: covers ? 0 : OPEN }, ...(covers ? { covers } : !grip && { welds: true }), lifts: null, base, ready: [], fast: FAST.map((v) => v * DEG),
    touches: (q, solids) => joints(q).some(([px, py, pz]) => pz < WIDE || solids.some((s) => overlap(s, { part: 'arm', shape: 'box', at: { x: px, y: py, z: pz - WIDE, yaw: 0 }, size: [2 * WIDE, 2 * WIDE, 2 * WIDE] }) > 0)),
    bars: (q) => joints(q).map((to, i, all) => ({ from: i ? all[i - 1] : arm.base.p, to, wide: WIDE, tool: i === all.length - 1 || undefined })),
  };
  arm.ready = readied(arm, [0, 0, 0, 0, 0, 0], () => true)!;
  arm.others = othersOf(arm, arm.ready, () => true);
  return arm;
}
