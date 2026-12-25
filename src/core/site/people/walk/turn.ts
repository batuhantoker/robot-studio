/** Turning on the spot or on the way, with nothing or with a load that swings round. */
import { turned } from '../../frames';
import { loadMeets } from './others/meets';
import { type Walker, type WalkerMemory, clean, roundTo, spotOf, toward } from './walker';

/** How fast people turn (rad/s), and get into it (rad/s²). */
const SPIN = 2.8, SPINS_UP = 14;

/** Round to a direction in their item's frame; gives what is left of it (rad). */
export function turnTo(m: WalkerMemory, yaw: number, dt: number, most = SPIN): number {
  const off = roundTo(m.at.yaw, yaw);
  m.spin = toward(m.spin, Math.min(Math.max(off * 6, -most), most), SPINS_UP * dt);
  if (Math.abs(off) < 0.004 && Math.abs(m.spin) < 0.15) {
    [m.at.yaw, m.spin] = [clean(turned(yaw)), 0];
    return 0;
  }
  m.at.yaw = turned(m.at.yaw + m.spin * dt);
  return Math.abs(roundTo(m.at.yaw, yaw));
}

/** The same, unless what they carry would swing into something: `hit` tells into whom or what. */
export function turnsTo(now: Walker, yaw: number): { left: number; hit: ReturnType<typeof loadMeets> } {
  const { m, dt } = now, was = m.at.yaw, here = spotOf(now), left = turnTo(m, yaw, dt, m.load ? 2.2 : SPIN);
  const hit = m.load && m.at.yaw !== was ? loadMeets(now, m.load, here, spotOf(now)) : null;
  if (!hit) return { left, hit };
  [m.at.yaw, m.spin] = [was, 0];
  return { left: Math.abs(roundTo(was, yaw)), hit };
}
