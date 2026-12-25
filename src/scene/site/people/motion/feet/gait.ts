/** A step as people take it: how long it is, how long a foot stands, and what the foot does from one landing to the next. */
import { through } from '../../mesh/field';

const DEG = Math.PI / 180;

/** One step (m) at a speed (m/s), for a leg this long from hip to ankle: 0.67 m at 1.31 m/s and 117 steps a minute. */
export const stepLength = (speed: number, leg: number): number => (0.3 + 0.285 * speed) * Math.sqrt(leg / 0.82);

/** The share of two steps for which a foot is on the floor: both are for a while, longer the slower one goes. */
export const standing = (speed: number): number => 0.72 - 0.076 * Math.min(speed, 2);

/** How far ahead of the hip a foot lands, in parts of a step. */
export const LANDS = 0.47;

/** Moments from one landing to the next, for a foot that stands for `STOOD` of the time. */
const STOOD = 0.62, AT = [0, 0.06, 0.115, 0.33, 0.42, 0.5, 0.57, 0.62, 0.68, 0.76, 0.84, 0.92, 1];
/** How far the toes are up, the heel being down, in degrees; below 0 the heel is up. */
const FOOT = through(AT, [19, 7, 0, 0, -5, -18, -40, -53, -50, -27, -5, 14, 19].map((d) => d * DEG), true);
/** The toes themselves against the floor: they stay on it until the very end. */
const TOES = through(AT, [19, 7, 0, 0, 0, 0, -5, -19, -44, -27, 1, 16, 19].map((d) => d * DEG), true);
/** How far the foot is lifted on top of that (m). */
const LIFT = through(AT, [0, 0, 0, 0, 0, 0, 0, 0, 0.012, 0.024, 0.019, 0.017, 0], true);

export interface FootNow {
  up: number;
  toes: number;
  lift: number;
}

/** What a foot does at a moment of its cycle, 0 where it lands, when it stands for `stood` of it. */
export function footNow(moment: number, stood: number, out: FootNow): FootNow {
  const at = moment < stood ? (moment * STOOD) / stood : STOOD + ((moment - stood) * (1 - STOOD)) / (1 - stood);
  out.up = FOOT(at);
  out.toes = TOES(at);
  out.lift = LIFT(at);
  return out;
}

/** How far a foot is lifted in a step to the side or on the spot, by how much of it is done (m). */
export const lifted = (done: number): number => 0.028 * Math.sin(Math.PI * done) ** 2;

/** The parts of its time in the air in which a foot gets up to speed and slows down; the very last of it goes straight down. */
const FASTER = 0.22, SLOWER = 0.26, SPEED = 1 / (1 - (FASTER + SLOWER) / 2);
/** How far a foot in the air has come on its way, by how much of its time is over. */
export function swung(done: number): number {
  const t = Math.min(done / 0.96, 1);
  return t < FASTER ? (SPEED * t * t) / (2 * FASTER) : t < 1 - SLOWER ? SPEED * (t - FASTER / 2) : 1 - (SPEED * (1 - t) ** 2) / (2 * SLOWER);
}
