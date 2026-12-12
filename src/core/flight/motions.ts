/**
 * Motion presets for aircraft: the rotors spool up and run, and the control surfaces go through their throws as
 * on a preflight check. Joints that neither spin nor steer (Ingenuity's legs) stay where they are.
 */
import type { Vec3 } from '../math/linear/vec';
import type { MotionClip, MotionPreset, MotionRobot } from '../motion/types';
import { type Airframe, type Sticks, airframeOf, airframePose, shownRate } from './airframe';

/** Seconds the rotors take to reach speed. */
const SPOOL = 2;

/** Angle turned by t seconds into a spool-up that ramps the rate linearly to `rate`. */
const spun = (t: number, rate: number) => (t < SPOOL ? (rate * t * t) / (2 * SPOOL) : rate * (t - SPOOL / 2));

function spinUp(frame: Airframe, q0: number[], size: number): MotionClip {
  const rate = shownRate(Math.min(Math.max(0.75 * size, 0.2), 1));
  const still: Sticks = { roll: 0, pitch: 0, yaw: 0, flap: 0 };
  return { period: 4, at: (t) => airframePose(frame, q0, spun(Math.max(t, 0), rate), still) };
}

/** Roll right and left, pitch up and down, yaw left and right, then flaps down and up: two seconds each. */
function controlCheck(frame: Airframe, q0: number[], size: number): MotionClip {
  const k = Math.min(Math.max(size, 0.25), 1.5), rate = shownRate(0.3), period = 8;
  return {
    period,
    at: (t) => {
      const u = ((t % period) + period) % period, phase = Math.floor(u / 2), w = Math.sin(Math.PI * (u - 2 * phase));
      const c: Sticks = {
        roll: phase === 0 ? k * w : 0,
        pitch: phase === 1 ? k * w : 0,
        yaw: phase === 2 ? k * w : 0,
        flap: phase === 3 ? k * Math.sin((Math.PI * (u - 6)) / 2) : 0,
      };
      return airframePose(frame, q0, spun(Math.max(t, 0), rate), c);
    },
  };
}

export function aircraftPresets(robot: MotionRobot, q0: number[], forward: Vec3): MotionPreset[] {
  const frame = airframeOf(robot, q0, forward);
  const out: MotionPreset[] = [];
  if (frame.rotors.length) out.push({ id: 'drive', label: 'Spin up', hint: 'Rotors spool up and run', build: (r, q, s) => spinUp(airframeOf(r, q, forward), q, s) });
  if (frame.surfaces.length) out.push({ id: 'controls', label: 'Controls', hint: 'Ailerons, elevator, rudder and flaps through their throws', build: (r, q, s) => controlCheck(airframeOf(r, q, forward), q, s) });
  return out;
}
