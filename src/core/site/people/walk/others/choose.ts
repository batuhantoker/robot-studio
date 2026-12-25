/** What to do about the others: step aside, slow down or wait. Each is tried out for the next seconds, and the easiest is done. */
import { PERSON } from '../../person';
import { SLOWS, SPEEDS_UP, type Track, placeAt, pointAt, sidesAt, yawAt } from '../../ways/track';
import { frontOf } from '../shape';
import { BEAT, type Walker } from '../walker';
import { type Someone, near, whereIn } from './crowd';

/** Metres to the left of the line, so many times that for a robot on the move, and parts of the pace. */
export const SIDES = Array.from({ length: 13 }, (_, i) => (i - 6) * 0.15);
const WIDER = 1.4, HASTES = [1, 0.65, 0.3, 0];
/** How many places ahead are tried out and announced. */
const BEATS = 24;
/** Who is further away than this doesn't matter yet (m). */
const FAR = 9;
/** Air between two bodies: with less they touch, and from here on it is comfortable (m); and how much more of both a robot gets that moves. */
const TOUCH = 0.03, EASY = 0.42, SHY = 0.1;
/** What it costs to run into someone, to be close to them or off the line for a second, to be a second late, to go further aside than before by a metre, to change the pace, and to go to the left. */
const HIT = 20, NEAR = 1.6, OFF = 0.35, LATE = 0.6, CHANGE = 0.5, PACE = 0.25, LEFT = 0.15;

/** Where one of the others will be at every beat, and where what they carry will be, as x and y. */
interface Met {
  at: Float64Array;
  front: Float64Array | null;
  /** From middle to middle: when they touch, and when it is comfortable. */
  hard: number;
  easy: number;
}

/** A robot, or something else that nobody can talk to, on the move. */
const isOff = ({ m, still }: Someone): boolean => !m && still < 0.5;

/** One of the others in the next seconds; null when they can't come near to somebody at `x`, `y` who goes this fast. */
function meet({ time, m }: Walker, s: Someone, x: number, y: number, fast: number): Met | null {
  const at = new Float64Array(2 * BEATS + 2), ahead = frontOf(s.m?.load ?? null), to: [number, number] = [0, 0];
  const robot = isOff(s), hard = PERSON.r + s.r + TOUCH + (robot ? SHY : 0), easy = hard + EASY - TOUCH + (robot ? SHY : 0), wide = easy + ahead + frontOf(m.load);
  let isNear = false;
  for (let k = 0; k <= BEATS; k++) {
    whereIn(s, time, k * BEAT, to);
    at[2 * k] = to[0];
    at[2 * k + 1] = to[1];
    isNear ||= (to[0] - x) ** 2 + (to[1] - y) ** 2 < (wide + fast * k * BEAT) ** 2;
  }
  if (!isNear) return null;
  const front = ahead ? new Float64Array(2 * BEATS + 2) : null;
  let [c, n] = [Math.cos(s.yaw), Math.sin(s.yaw)];
  if (front) for (let k = 0; k <= BEATS; k++) {
    const dx = at[2 * k + 2] - at[2 * k], dy = at[2 * k + 3] - at[2 * k + 1], far = Math.hypot(dx, dy);
    if (far > 0.02) [c, n] = [dx / far, dy / far];
    front.set([at[2 * k] + c * ahead, at[2 * k + 1] + n * ahead], 2 * k);
  }
  return { at, front, hard, easy };
}

/** What it costs to be at a place at a beat, for how near to one of them it is; Infinity where they touch. */
function nearness(x: number, y: number, k: number, { at, front, hard, easy }: Met): number {
  let d = (x - at[2 * k]) ** 2 + (y - at[2 * k + 1]) ** 2;
  if (front) d = Math.min(d, (x - front[2 * k]) ** 2 + (y - front[2 * k + 1]) ** 2);
  return d >= easy * easy ? 0 : d < hard * hard ? Infinity : NEAR * ((easy - Math.sqrt(d)) / (easy - hard)) ** 2;
}

/** How fast somebody gets aside who walks at `v`, or stands and takes a step (m/s). */
export const sideways = (v: number): number => (v < 0.05 ? 0.35 : Math.min(0.5, 0.12 + 0.4 * v));

const tried = new Float64Array(2 * BEATS + 2), chosen = new Float64Array(2 * BEATS + 2);

/** Goes on in thought, `side` metres to the left at a part of the pace, and gives what that costs, up to `most`; they like to be `aim` metres aside. The places are left in `tried`. */
function tryOut({ m }: Walker, track: Track, pace: number, { stop, side: aim }: Stop, met: readonly Met[], side: number, haste: number, most: number): number {
  // Whoever has waited for long doesn't mind a little closeness.
  const front = frontOf(m.load), shy = 1 / (1 + m.stuck);
  let { s, aside } = m.walk!, v = m.speed, sum = 0;
  for (let k = 0; k <= BEATS; k++) {
    if (sum >= most) return Infinity;
    const i = pointAt(track, s), [x, y] = placeAt(track, s, aside), yaw = front ? yawAt(track, s) : 0;
    tried[2 * k] = x;
    tried[2 * k + 1] = y;
    for (const o of met) {
      const cost = Math.max(nearness(x, y, k, o), front ? nearness(x + front * Math.cos(yaw), y + front * Math.sin(yaw), k, o) : 0);
      if (cost === Infinity) {
        for (let j = k + 1; j <= BEATS; j++) tried.copyWithin(2 * j, 2 * k, 2 * k + 2);
        // Much can happen until then.
        return sum + HIT * (1 - k / (BEATS + 6)) ** 2;
      }
      sum += cost * BEAT * (s < stop - 0.05 ? shy : 0.2 * shy);
    }
    if (k === BEATS) break;
    const can = Math.min(pace, track.fast[i], Math.sqrt(2 * SLOWS * Math.max(stop - s, 0))), top = can * haste, [left, right] = sidesAt(track, i), room = 0.7 * (track.long - s);
    v = v < top ? Math.min(top, v + SPEEDS_UP * BEAT) : Math.max(top, v - 1.3 * SLOWS * BEAT);
    s = Math.min(stop, s + v * BEAT);
    const by = sideways(v) * BEAT, want = Math.min(Math.max(side, -right, -room), left, room);
    aside += Math.min(Math.max(want - aside, -by), by);
    sum += (OFF * (aside - aim) ** 2 + (can > 0.05 ? LATE * Math.max(1 - v / can, 0) : 0)) * BEAT;
  }
  return sum;
}

/** Where on their line they go no further for now, and how far to its left they stand there (m). */
export interface Stop {
  stop: number;
  side: number;
}

/** Look at the others, and settle on a side and a pace for the next moments. */
export function choose(now: Walker, track: Track, pace: number, stop: Stop): void {
  const { m } = now, [x, y] = placeAt(track, m.walk!.s, m.walk!.aside), met: Met[] = [], was = { side: m.side, haste: m.haste };
  let least = Infinity, wide = 1;
  // Round a bend and aside they get further than along their line.
  const fast = 1.5 * Math.max(pace, m.speed) + 0.6;
  for (const s of near(now)) if ((s.x - x) ** 2 + (s.y - y) ** 2 < FAR * FAR) {
    const o = meet(now, s, x, y, fast);
    if (o) met.push(o);
    if (isOff(s)) wide = WIDER;
  }
  const weigh = (side: number, haste: number) => {
    // Back to the line is no change of mind.
    const more = Math.sign(side) === Math.sign(was.side) ? Math.max(Math.abs(side) - Math.abs(was.side), 0) : Math.abs(side);
    const besides = CHANGE * more + PACE * Math.abs(haste - was.haste) + LEFT * Math.max(side, 0), cost = tryOut(now, track, pace, stop, met, side, haste, least - besides) + besides;
    if (cost >= least - 1e-9) return;
    [least, m.side, m.haste] = [cost, side, haste];
    chosen.set(tried);
  };
  weigh(0, 1);
  if (met.length && least > 0.02) for (const haste of HASTES) for (const side of SIDES) if (haste !== 1 || side) weigh(side * wide, haste);
  m.then = now.time;
  m.ahead = Array.from(chosen, (v) => Math.round(v * 1000) / 1000 || 0);
}
