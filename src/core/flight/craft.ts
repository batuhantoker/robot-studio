/**
 * Kinematic flight: smooth, believable motion from the sticks rather than an aerodynamic simulation.
 * World frame: z up, yaw from +x toward +y. Pitch is nose up, roll is right wing down.
 */
import type { Vec3 } from '../math/linear/vec';

export const G = 9.81;
export const DEG = Math.PI / 180;

/** Keys and stick, each -1..1: ahead (or throttle), turn right, climb, slide right; `fast` is Shift. */
export interface FlightInput {
  ahead: number;
  turn: number;
  climb: number;
  slide: number;
  fast: boolean;
}

export const NO_INPUT: FlightInput = { ahead: 0, turn: 0, climb: 0, slide: 0, fast: false };

export interface Craft {
  /** Centre of the craft (m) and its heading (rad). */
  p: Vec3;
  v: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  airborne: boolean;
  /** Share of full power, for the rotors and the readout. */
  power: number;
}

/** Ground height under a point (m), and the gap the landing gear keeps from it. */
export type Ground = (x: number, y: number) => number;

export const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The craft's attitude as a rotation (row-major) in the world, for a model whose nose points along `nose` (yaw of it). */
export function attitude(c: Pick<Craft, 'yaw' | 'pitch' | 'roll'>, nose = 0): [number, number, number, number, number, number, number, number, number] {
  const [cy, sy] = [Math.cos(c.yaw), Math.sin(c.yaw)];
  const [cp, sp] = [Math.cos(-c.pitch), Math.sin(-c.pitch)];
  const [cr, sr] = [Math.cos(c.roll), Math.sin(c.roll)];
  const [cn, sn] = [Math.cos(-nose), Math.sin(-nose)];
  // Rz(yaw) · Ry(-pitch) · Rx(roll) · Rz(-nose)
  const A = [
    [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr],
    [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr],
    [-sp, cp * sr, cp * cr],
  ];
  const N = [[cn, -sn, 0], [sn, cn, 0], [0, 0, 1]];
  const out: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out.push(A[i][0] * N[0][j] + A[i][1] * N[1][j] + A[i][2] * N[2][j]);
  return out as [number, number, number, number, number, number, number, number, number];
}
