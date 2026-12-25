/** The way up or down a slope: level at both ends, a bend, straight, a bend back; and how a stiff good lies on it. */
import type { Way } from './ride';

/** Level at each end, so that what comes in or goes out still lies flat, and the radius of the bends (m, chosen). */
const LEVEL = 0.4, BEND = 0.8;
/** The steepest that cartons still hold on (rad). */
const STEEP = (18 * Math.PI) / 180;

/** How high it gets along so much of the floor when its straight part rises by `tilt`. */
const climb = (length: number, tilt: number): number => 2 * BEND * (1 - Math.cos(tilt)) + (length - 2 * LEVEL - 2 * BEND * Math.sin(tilt)) * Math.tan(tilt);

export interface Incline extends Way {
  /** From end to end (m), at most what was asked for; and how steep the straight part is (rad), below 0 downwards. */
  rise: number;
  tilt: number;
  /** Where along the way its bends begin and end. */
  bends: readonly [number, number, number, number];
}

export function incline(length: number, height: number, rise: number): Incline {
  const down = rise < 0 ? -1 : 1, up = Math.min(Math.abs(rise), climb(length, STEEP));
  let [low, high] = [0, STEEP];
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (climb(length, mid) < up) low = mid;
    else high = mid;
  }
  const tilt = high, round = BEND * tilt, over = BEND * Math.sin(tilt), a = LEVEL, b = a + round, c = b + (length - 2 * LEVEL - 2 * over) / Math.cos(tilt), d = c + round;
  // From either end into the straight part it is the same.
  const from = (s: number): [x: number, z: number, tilt: number] => {
    if (s <= a) return [s, 0, 0];
    const t = Math.min((s - a) / BEND, tilt), on = Math.max(0, s - b);
    return [a + BEND * Math.sin(t) + on * Math.cos(tilt), BEND * (1 - Math.cos(t)) + on * Math.sin(tilt), t];
  };
  const whole = d + LEVEL;
  const at = (s: number) => {
    const half = s < whole / 2, [x, z, t] = from(half ? s : whole - s);
    return { x: half ? x - length / 2 : length / 2 - x, y: 0, z: height + down * (half ? z : up - z), yaw: 0, tilt: down * t };
  };
  return { length: whole, at, rise: down * up, tilt: down * tilt, bends: [a, b, c, d] };
}

/** How many places under a good are looked at: an even number, so that the middle of a hump lies between two. */
const PLACES = 12;

/**
 * How a stiff good lies that reaches `half` to either side of `s`: on the two highest places under it that hold its middle.
 * In a hollow those are its ends, on a hump the top of it, over which it tips.
 */
export function resting(way: Way, s: number, half: number): { z: number; tilt: number } {
  const { x: mid } = way.at(s), under = Array.from({ length: PLACES }, (_, i) => {
    const u = s + half * ((2 * i) / (PLACES - 1) - 1), on = Math.min(Math.max(u, 0), way.length), p = way.at(on);
    return { x: p.x - mid + u - on, z: p.z };
  });
  let best = { z: -Infinity, tilt: 0 };
  for (const a of under) for (const b of under) {
    if (a.x > 0 || b.x <= 0) continue;
    const slope = (b.z - a.z) / (b.x - a.x), z = a.z - a.x * slope;
    if (z > best.z + 1e-12) best = { z, tilt: Math.atan(slope) };
  }
  return best;
}
