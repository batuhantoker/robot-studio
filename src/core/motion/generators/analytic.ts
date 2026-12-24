/** Motions defined joint by joint, no IK: a ripple through every joint, and spinning wheels. */
import { enforceLimits } from '../../chain/limbs/limits';
import type { MotionClip, MotionRobot } from '../types';

function centred(lo: number, hi: number, q: number, amp: number): [number, number] {
  const a = Math.min(amp, (hi - lo) / 2);
  return [Math.min(Math.max(q, lo + a), hi - a), a];
}

export function jointWave(robot: MotionRobot, q0: number[], size: number, only = robot.joints.map((_, i) => i), period = 4): MotionClip {
  const params = only.map((i) => {
    const { limits: [lo, hi] } = robot.joints[i];
    return centred(lo, hi, q0[i], size * 0.18 * Math.min(hi - lo, 2 * Math.PI));
  });
  return {
    period,
    at: (t) => {
      const q = [...q0];
      params.forEach(([c, a], k) => (q[only[k]] = c + a * Math.sin((2 * Math.PI * t) / period - (k / only.length) * Math.PI * 1.5)));
      return q;
    },
  };
}

/** Joints of wheel limbs turn continuously; joints elsewhere hold their pose. */
export function drive(robot: MotionRobot, q0: number[], wheels: Set<number>, size: number, period = 3): MotionClip {
  const spin = robot.joints.map((j, i) => wheels.has(i) && j.type === 'hinge' && (j.continuous || j.limits[1] - j.limits[0] >= 2 * Math.PI - 1e-6));
  return {
    period,
    at: (t) => enforceLimits(robot.joints, q0.map((v, i) => (spin[i] ? v + size * ((2 * Math.PI * t) / period) : v))),
  };
}
