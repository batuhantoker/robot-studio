/** What somebody knows of the line they walk: how fast its bends can be taken, how far they can step aside, and where two can't pass each other. */
import { FAR, type Floor, LEAST, type Point, STANDS, roomAt } from './floor';

/** Pressed outwards in a bend by this much people feel fine; slower and faster they get by that (m/s²). */
const LEAN = 0.9;
export const SPEEDS_UP = 1, SLOWS = 1.1;
/** How fast they squeeze through the narrowest gap (m/s). */
const EASY = 0.6;
/** Nobody is faster than this anywhere (m/s). */
const RUNS = 3;
/** Nobody steps aside further than this (m). */
export const ASIDE = 1.3;
/** Back to the line they come by this much for every metre they go on. */
const BACK = 0.3;
/** To pass each other, two need this much room for their middles, side by side (m). */
const ABREAST = 0.6;
/** Between two narrow stretches somebody can only wait if there is this much (m). */
const BREAK = 1.2;

export type Sides = readonly [left: number, right: number];

export interface Track {
  line: readonly Point[];
  floor: Floor;
  /** Between its points and altogether (m). */
  pace: number;
  long: number;
  /** At each point: the way it goes there, and how fast it can be walked there (m/s). */
  yaw: Float64Array;
  fast: Float64Array;
  /** At each point, how far someone's middle can go to the left and to the right of it (m), and how far one goes there who has to come back in time; worked out when somebody asks. */
  reaches: Sides[];
  sides: Sides[];
  /** Where two can't pass each other: from and to, in metres along it. */
  narrow: readonly (readonly [number, number])[];
  /** How far it goes on before something stands on it (m). */
  open: number;
}

const kept = new WeakMap<readonly Point[], Track>();

/** A line doesn't change once it is walked on, so this is worked out once for each, and again for another floor. */
export function trackOf(line: readonly Point[], floor: Floor): Track {
  const was = kept.get(line);
  if (was?.floor === floor) return was;
  const n = line.length, pace = n > 1 ? Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) : 0, yaw = new Float64Array(n), fast = new Float64Array(n).fill(RUNS);
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, n - 1)];
    yaw[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    // Goes on past π, so that it can be mixed.
    if (i) yaw[i] = yaw[i - 1] + Math.atan2(Math.sin(yaw[i] - yaw[i - 1]), Math.cos(yaw[i] - yaw[i - 1]));
  }
  for (let i = 1; i < n - 1; i++) fast[i] = Math.min(Math.sqrt((LEAN * 2 * pace) / Math.max(Math.abs(yaw[i + 1] - yaw[i - 1]), 1e-3)), EASY + 4 * Math.max(roomAt(floor, ...line[i]) - LEAST, 0));
  for (let i = n - 2; i >= 0; i--) fast[i] = Math.min(fast[i], Math.sqrt(fast[i + 1] ** 2 + 2 * SLOWS * pace));
  // Between two things that are close together there may be less room halfway from one point to the next.
  const isShut = (i: number, by = 0) => roomAt(floor, line[i][0] + (line[i - 1][0] - line[i][0]) * by, line[i][1] + (line[i - 1][1] - line[i][1]) * by) < STANDS - 1e-4;
  let open = Infinity;
  for (let i = 1; i < n - 1 && open === Infinity; i++) if (isShut(i, 0.5) || isShut(i)) open = (isShut(i, 0.5) ? i - 0.5 : i) * pace;
  const track = { line, floor, pace, long: pace * (n - 1), yaw, fast, reaches: [], sides: [], narrow: [] as [number, number][], open };
  kept.set(line, track);
  track.narrow = narrowIn(track);
  return track;
}

/** The point nearest to `s` metres along it, by its place in the line. */
export const pointAt = ({ pace, line }: Track, s: number): number => (pace ? Math.min(Math.max(Math.round(s / pace), 0), line.length - 1) : 0);

const mix = (all: ArrayLike<number>, s: number, pace: number): number => {
  const u = Math.min(Math.max(pace ? s / pace : 0, 0), all.length - 1), i = Math.min(Math.floor(u), Math.max(all.length - 2, 0));
  return all.length > 1 ? all[i] + (all[i + 1] - all[i]) * (u - i) : all[0];
};
export const yawAt = ({ yaw, pace }: Track, s: number): number => mix(yaw, s, pace);
export const fastAt = ({ fast, pace }: Track, s: number): number => mix(fast, s, pace);

/** The place `s` metres along it and `aside` metres to its left. */
export function placeAt(track: Track, s: number, aside = 0): [x: number, y: number] {
  const { line, pace } = track, u = Math.min(Math.max(pace ? s / pace : 0, 0), line.length - 1), i = Math.min(Math.floor(u), Math.max(line.length - 2, 0)), t = u - i;
  const [a, b] = [line[i], line[Math.min(i + 1, line.length - 1)]], yaw = aside ? yawAt(track, s) : 0;
  return [a[0] + (b[0] - a[0]) * t - aside * Math.sin(yaw), a[1] + (b[1] - a[1]) * t + aside * Math.cos(yaw)];
}

/** How far to one side somebody's middle can go: on from where the room ends that is known of. */
function reach({ line, yaw, floor }: Track, i: number, side: number): number {
  const [x, y] = line[i], ux = -Math.sin(yaw[i]) * side, uy = Math.cos(yaw[i]) * side;
  let off = 0;
  while (off < ASIDE) {
    const more = roomAt(floor, x + ux * off, y + uy * off) - LEAST;
    if (more < 0.02) return Math.max(0, off + Math.min(more, 0));
    off += more;
  }
  return ASIDE;
}

/** How far aside one can be at a point (m), and still be back in time where there is less room. */
export function sidesAt(track: Track, i: number): Sides {
  const was = track.sides[i];
  if (was) return was;
  let [left, right] = [ASIDE, ASIDE];
  for (let j = i, back = 0; j < track.line.length && back < ASIDE; j++, back += BACK * track.pace) {
    const [l, r] = (track.reaches[j] ??= [reach(track, j, 1), reach(track, j, -1)]);
    [left, right] = [Math.min(left, l + back), Math.min(right, r + back)];
  }
  return (track.sides[i] = [left, right]);
}

function narrowIn(track: Track): [number, number][] {
  const { line, pace, floor } = track, all: [number, number][] = [];
  line.forEach(([x, y], i) => {
    if (2 * (Math.min(roomAt(floor, x, y), FAR) - LEAST) >= ABREAST) return;
    const s = i * pace, last = all[all.length - 1];
    if (reach(track, i, 1) + reach(track, i, -1) >= ABREAST) return;
    if (last && s - last[1] < BREAK) last[1] = s;
    else all.push([s, s]);
  });
  return all;
}
