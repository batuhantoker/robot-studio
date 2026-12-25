/** Narrow stretches, where two can't pass each other: whoever is in one comes out before anyone goes in from the other end. */
import { PERSON } from '../../person';
import { type Point, floorOf } from '../../ways/floor';
import { type Track, placeAt, sidesAt, trackOf, yawAt } from '../../ways/track';
import { airBetween, discsOf, halfOf, reachOf } from '../shape';
import type { Walker } from '../walker';
import { SIDES, type Stop } from './choose';
import { type Someone, others } from './crowd';

const NEAREST = [...SIDES].sort((a, b) => Math.abs(a) - Math.abs(b));

/** Two whose lines are this near to each other meet (m). */
const NEAR = 0.6;
/** From this far before a stretch somebody takes it for themselves, unless another has it (m); and after so many seconds without getting there they let go of it. */
const TAKES = 3, LETS_GO = 2;
/** Who is this near to its beginning is in it (m). */
const DOOR = 0.05;
const STEP = 0.35;
/** Whoever waits stays so far from the mouth, and so far from where the other comes by (m), up to so far beyond the stretch (m). */
const BEFORE = 0.35, AIR = 0.08, BEYOND = 4;

/** Where somebody stops, and for whom; `clear` when the other gets by there. */
export interface Wait extends Stop {
  who: string;
  clear: boolean;
}

function* along(track: Track, from: number, to: number, step = STEP): Iterable<readonly [s: number, at: Point]> {
  for (let s = Math.max(from, 0); s < to + step; s += step) yield [Math.min(s, to), placeAt(track, Math.min(s, to))];
}

/** Whether two stretches lead through the same place against each other. */
function against(a: Track, [a0, a1]: readonly [number, number], b: Track, [b0, b1]: readonly [number, number]): boolean {
  for (const [s, p] of along(a, a0, a1)) for (const [u, q] of along(b, b0, b1)) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < NEAR && Math.cos(yawAt(a, s) - yawAt(b, u)) < -0.3) return true;
  return false;
}

/** Whether somebody stands on a stretch, so that nobody gets past them. */
const standsIn = (track: Track, from: number, to: number, o: Someone): boolean => {
  if (o.m ? o.m.walk && o.m.speed > 0.05 : o.still < 0.5) return false;
  for (const [, p] of along(track, from, to)) if (Math.hypot(p[0] - o.x, p[1] - o.y) < PERSON.r + o.r) return true;
  return false;
};

/** Where they wait for somebody to come out: as near to the mouth as the other gets by there, both with what they carry. */
function besides(now: Walker, track: Track, mouth: number, other: Someone): Wait {
  const { m } = now, { s, aside } = m.walk!, r = halfOf(other.m?.load ?? null), line = other.m?.walk && trackOf(other.m.walk.line, floorOf(now.around.layout));
  const comes = line ? [...along(line, other.m!.walk!.s, Math.min(line.long, (other.m!.claim?.[1] ?? other.m!.walk!.s) + BEYOND), 0.2)].map(([, [x, y]]) => ({ x, y, r })) : discsOf(other);
  let best: Wait = { stop: s, side: aside, who: other.id, clear: false }, most = -Infinity;
  for (let i = Math.floor((mouth - BEFORE - reachOf(m.load)) / track.pace); i * track.pace > s; i--) {
    const [left, right] = sidesAt(track, i);
    for (const side of NEAREST) if (side <= left && -side <= right) {
      const [x, y] = placeAt(track, i * track.pace, side), air = airBetween(discsOf({ x, y, yaw: track.yaw[i], r: PERSON.r, m }), comes);
      if (air > most) [best, most] = [{ stop: i * track.pace, side, who: other.id, clear: air >= AIR }, air];
      if (best.clear) return best;
    }
  }
  return best;
}

/** Where somebody stops for the narrow stretch that comes next, and for whom; null when they can go on. What they take they keep until they are through, but who isn't in yet lets out whoever is. */
export function waitsBefore(now: Walker, track: Track): Wait | null {
  const { m } = now, { s } = m.walk!, next = track.narrow.find(([, to]) => to > s), floor = floorOf(now.around.layout);
  if (!next || next[0] - s > TAKES || (m.stuck > LETS_GO && next[0] - s > 0.3)) m.claim = null;
  if (!next || next[0] - s > TAKES) return null;
  if (s >= next[0] - DOOR) {
    m.claim = [...next];
    return null;
  }
  const comes = ({ m: o }: Someone): boolean => !!o?.claim && !!o.walk && (!m.claim || o.walk.s >= o.claim[0] - DOOR) && against(track, next, trackOf(o.walk.line, floor), [Math.max(o.claim[0], o.walk.s), o.claim[1]]);
  const all = others(now), taken = all.find(comes) ?? (m.claim ? undefined : all.find((o) => standsIn(track, next[0], Math.min(next[1], track.long - 0.3), o)));
  if (!taken) {
    if (m.stuck <= LETS_GO) m.claim = [...next];
    return null;
  }
  m.claim = null;
  return besides(now, track, next[0], taken);
}
