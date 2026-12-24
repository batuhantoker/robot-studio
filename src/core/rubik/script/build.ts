/**
 * Where each fingertip goes during every beat of the solve, in the hand frame of plan.ts with the cube's centre at
 * rest as origin, for a cube 57 mm across (other hands scale it). A curled finger can't move sideways, so each
 * finger works in its own column (its knuckle's sideways position) and the thumb on the cube's face on its side.
 * Turns are pressed, not dragged: a fingertip pressing the far face off-centre and the thumb pressing its own face
 * off-centre make a turning moment, the face slides under them, and they let go early so the layer flicks on to its
 * detent. Flips are pushed just past tipping and the cube falls onto its new face. This is choreography, not contact
 * physics: the cube is not simulated.
 */
import type { Vec3 } from '../../math/linear/vec';
import { type Beat, TIMING, progress } from '../timeline';
import { A, F, type Finger, type Layout, S, TOP } from './layout';

const LOW = -0.009;

export interface Key {
  at: number;
  p: Vec3;
  /** 'hand' stays put; 'cube' and 'layer' move with the cube or its top layer. */
  on?: 'hand' | 'cube' | 'layer';
  /** Pressed against a turning face where it crosses this column ('far') or depth ('side'), the face sliding under it. */
  slide?: 'far' | 'side';
  /** Ride the cube as it was at this phase instead of now: a fingertip leaving the face where it let go. */
  frozen?: number;
  /** Riding just off the face on the way in, not yet touching. */
  hover?: boolean;
}

type Track = Key[];
export type Script = Partial<Record<Finger, Track>>;

export const hand = (p: Vec3, at: number): Key => ({ at, p, on: 'hand' });
/** A column on the face; a finger whose knuckle is just past the edge presses the edge rather than crowding its neighbour. */
const clampFace = (x: number) => Math.min(Math.max(x, -A), A);

/** The phase at which a beat's motion reaches `f` of the way. */
export function phaseAt(kind: Beat['kind'], f: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (progress(kind, mid) < f) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Pressing fingers let go a little over a third of the way through a turn; past that the face slides away from them. */
const TURN_UPTO = 0.4;
/** Flipping fingers push the cube just past tipping over, then let it fall onto its new face. */
const FLIP_UPTO = 0.42;

export function build({ columns: cols, thumb: spot }: Layout): Record<Beat['kind'], Script> {
  const has = (f: Finger) => cols[f] !== undefined;
  const col = (f: Finger) => cols[f] ?? 0;
  const digits = (['index', 'middle', 'ring', 'little'] as const).filter(has);
  const onFace = digits.filter((f) => Math.abs(col(f)) <= A + 0.002);
  // A finger at the face's edge curls in as it rolls the cube; next to a close neighbour it would land on it.
  const rollers = onFace.filter((f) => Math.abs(col(f)) <= A - 0.003 || onFace.every((g) => g === f || Math.abs(col(g) - col(f)) >= 0.026));
  const cradle: Script = { thumb: [hand([S + 0.0005, ...spot.rest], 0)] };
  for (const f of digits) cradle[f] = [hand([clampFace(col(f)), F + 0.0005, f === 'middle' ? 0.008 : 0.002], 0)];
  const rest = (f: Finger, at: number): Key => ({ ...cradle[f]![0], at });
  const flat = (f: Finger): Vec3 => (f === 'thumb' ? [0.07, -0.012, -0.03] : [col(f), 0.112, -0.04]);
  const back = (f: Finger): Vec3 => {
    const r = cradle[f]![0].p;
    return f === 'thumb' ? [r[0] + 0.012, r[1], r[2]] : [r[0], r[1] + 0.014, r[2] + 0.006];
  };
  /** Out of the way, and back to the cube from outside rather than sweeping up past a neighbour. */
  const away = (f: Finger): Track => [rest(f, 0), hand(flat(f), 0.22), hand(flat(f), 0.78), hand(back(f), 0.9), rest(f, 1)];
  const hold = (f: Finger, h: number): Track => {
    const p: Vec3 = [clampFace(col(f)), F, h];
    return [rest(f, 0), hand([p[0], p[1] + 0.006, h], 0.12), hand(p, 0.24), hand(p, 0.8), rest(f, 1)];
  };
  /** Press a turning face and ride it until it starts sliding away, then lift straight off it. */
  const press = (kind: Beat['kind'], f: Finger, p: Vec3, slide: 'far' | 'side', on: 'cube' | 'layer'): Track => {
    const t = TIMING[kind], off = phaseAt(kind, TURN_UPTO);
    const lifted: Vec3 = slide === 'far' ? [p[0], p[1] + 0.009, p[2]] : [p[0] + 0.009, p[1], p[2]];
    const near: Vec3 = slide === 'far' ? [p[0], p[1] + 0.007, p[2]] : [p[0] + 0.007, p[1], p[2]];
    return [rest(f, 0), { at: t.from * 0.45, p: near, slide, on, hover: true }, { at: t.from, p, slide, on }, { at: off, p, slide, on },
      { at: off + 0.1, p: lifted, slide, on, frozen: off }, rest(f, 1)];
  };
  /** Touch `p` on the cube from `from`, ride it until `upto` of a flip, then lift off to `leave` and come back round by `via`. */
  const ride = (kind: Beat['kind'], f: Finger, p: Vec3, upto: number, leave: Vec3, via?: Vec3, from: Vec3 = [0, 0.008, 0]): Track => {
    const t = TIMING[kind], off = phaseAt(kind, upto);
    const near: Vec3 = [p[0] + from[0], p[1] + from[1], p[2] + from[2]];
    return [rest(f, 0), { at: t.from * 0.45, p: near, on: 'cube', hover: true }, { at: t.from, p, on: 'cube' }, { at: off, p, on: 'cube' },
      { at: off + 0.1, p: leave, on: 'cube', frozen: off }, ...(via ? [hand(via, Math.min(off + 0.18, 0.92))] : []), rest(f, 1)];
  };
  /** The thumb steadies the cube from its own face through the start of a roll, then lifts clear. */
  const steady = (kind: Beat['kind']): Track => ride(kind, 'thumb', [S, ...spot.flip], FLIP_UPTO, [S + 0.009, ...spot.flip], undefined, [0.007, 0, 0]);

  // Clockwise needs a press on the thumb's half of the far face; counter-clockwise on the little finger's half.
  const thumbHalf = onFace.filter((f) => col(f) > 0.004);
  const littleHalf = onFace.filter((f) => col(f) <= 0.004);
  const cwPushers = thumbHalf.length ? thumbHalf.slice(-1) : onFace.slice(0, 1);
  const ccwPushers = littleHalf.length ? littleHalf : onFace.slice(-1);
  const turn = (kind: Beat['kind'], pushers: Finger[], at: [number, number], h: number, holders: Finger[], on: 'cube' | 'layer'): Script => {
    const sc: Script = { thumb: press(kind, 'thumb', [S, ...at], 'side', on) };
    for (const f of digits) {
      if (pushers.includes(f)) sc[f] = press(kind, f, [clampFace(col(f)), F, h], 'far', on);
      else if (holders.includes(f)) sc[f] = hold(f, LOW - 0.002);
      else sc[f] = away(f);
    }
    return sc;
  };
  const scripts: Record<Beat['kind'], Script> = {
    cw: turn('cw', cwPushers, spot.cw, TOP, littleHalf.filter((f) => !cwPushers.includes(f)), 'layer'),
    ccw: turn('ccw', ccwPushers, spot.ccw, TOP, thumbHalf.filter((f) => !ccwPushers.includes(f)), 'layer'),
    yawR: turn('yawR', cwPushers, spot.yawR, 0.014, [], 'cube'),
    yawL: turn('yawL', ccwPushers, spot.yawL, 0.014, [], 'cube'),
    flipFar: { thumb: steady('flipFar') },
    flipNear: { thumb: steady('flipNear') },
    scramble: {},
    hold: {},
  };
  for (const f of digits) {
    const x = clampFace(col(f));
    scripts.flipFar[f] = rollers.includes(f)
      // Pressed high, like tipping a box over: the contact rides up and in, clear of the bottom edge swinging out.
      ? ride('flipFar', f, [x, F, 0.014], FLIP_UPTO, [x, F + 0.009, 0.014], [x, 0.05, 0.03])
      : away(f);
    // The fingertips hook the top's far edge and pull it over towards them.
    scripts.flipNear[f] = rollers.includes(f)
      ? ride('flipNear', f, [x, A - 0.008, F], FLIP_UPTO, [x, A + 0.004, F + 0.008])
      : away(f);
  }
  for (const f of ['thumb', ...digits] as Finger[]) {
    scripts.scramble[f] = [rest(f, 0), hand(flat(f), 0.1), hand(flat(f), 0.9), rest(f, 1)];
    scripts.hold[f] = [rest(f, 0)];
  }
  return scripts;
}
