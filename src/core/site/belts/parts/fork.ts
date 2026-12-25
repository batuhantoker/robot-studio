/** Where a second line leaves a conveyor or comes into it: its two lanes, what goods stand on there, and the legs under it. */
import { out, upon } from '../../frames';
import type { ChoiceField, Solid } from '../../kind';
import type { Pose, Setting } from '../../types';
import { DEEP, FIELDS, SIDE, leg, legsOf, opening } from '../belt';
import { largest, outer } from './rails';
import { GAP, type Way } from './ride';

export interface ForkSet extends Record<string, Setting> {
  angle: string;
  side: string;
  width: number;
  height: number;
  speed: number;
}

/** The lane straight on, and the one from or to the side. */
export type LaneId = 'main' | 'side';

export interface Fork {
  width: number;
  /** Of the main lane, whose middle is the origin. */
  length: number;
  /** Where the middles of the two lanes cross, and how far from there each of the two lines ends. */
  cross: number;
  arm: number;
  /** Between the lanes, and the way the side line lies, seen from where they cross. */
  angle: number;
  aside: number;
  /** From where to where along the side lane it bends, and from the middle of a lane to the rail on the outside of that. */
  bend: readonly [from: number, to: number];
  rail: number;
  /** How far past a way in the front of a good may come until it is let go on. */
  hold: number;
  ways: Readonly<Record<LaneId, Way>>;
}

export const choices = {
  angle: { type: 'choice', label: 'Angle', options: [['30', '30°'], ['45', '45°']], start: '45' },
  side: { type: 'choice', label: 'Side', options: [['left', 'Left'], ['right', 'Right']], start: 'left' },
} satisfies Record<string, ChoiceField>;

export const sizes = { width: FIELDS.width, height: FIELDS.height, speed: FIELDS.speed };

/**
 * One line that becomes two. Before they part there is a place for a good to wait, and another at the end of each,
 * clear of everything that goes the other way.
 */
export function parting({ angle, side, width, height: z }: ForkSet): Fork {
  const a = (Number(angle) * Math.PI) / 180, hand = side === 'right' ? -1 : 1, radius = 0.5 + width / 2, slope = Math.tan(a / 2), part = radius * slope;
  const [long, wide] = largest(width), rail = outer(width, radius), hold = long / 2 + 0.05;
  const least = Math.max(rail / slope + hold, long + (wide / 2 + GAP) / slope + 0.03, (width / 2 + SIDE) / slope + 0.03 / Math.sin(a));
  const length = Math.ceil((part + hold + least) * 10 - 1e-9) / 10, arm = length - part - hold, start = -length / 2;
  const at = (s: number): Pose => {
    const before = Math.min(s, hold), t = Math.min(Math.max(s - hold, 0) / radius, a), after = Math.max(s - hold - radius * a, 0);
    return { x: start + before + radius * Math.sin(t) + after * Math.cos(a), y: hand * (radius * (1 - Math.cos(t)) + after * Math.sin(a)), z, yaw: hand * t };
  };
  return {
    width, length, cross: length / 2 - arm, arm, angle: a, aside: hand * a, bend: [hold, hold + radius * a], rail, hold,
    ways: { main: { length, at: (s) => upon(z, start + s) }, side: { length: hold + radius * a + arm - part, at } },
  };
}

/** Two lines that become one: the same in a mirror, gone through from the other end. */
export function joining(set: ForkSet): Fork {
  const f = parting(set), { main, side } = f.ways, [from, to] = f.bend, back = ({ length, at }: Way): Way => ({
    length,
    at(s) {
      const { x, y, z, yaw } = at(length - s);
      return { x: -x, y, z, yaw: 0 - yaw };
    },
  });
  return { ...f, cross: -f.cross, aside: Math.PI - f.aside, bend: [side.length - to, side.length - from], hold: f.arm - f.rail / Math.tan(f.angle / 2), ways: { main: back(main), side: back(side) } };
}

/** The floor under its two decks: the main one, and the other from the edge of that to its end. */
function decks({ length, cross, arm, angle, aside }: Fork, wide: number): { at: Pose; long: number }[] {
  const from = (wide / 2) * Math.tan(angle / 2);
  return [{ at: upon(0), long: length }, { at: out(upon(0, cross, 0, aside), upon(0, (from + arm) / 2)), long: arm - from }];
}

/** Where its legs stand: under the main lane, and under the end of the other. */
export const legsUnder = ({ length, cross, arm, aside }: Fork): Pose[] => [...legsOf(length).map((x) => upon(0, x)), out(upon(0, cross, 0, aside), upon(0, arm - 0.15))];

export function solidsOf(fork: Fork, { width, height }: ForkSet): Solid[] {
  const wide = width + 2 * SIDE;
  return [
    ...decks(fork, wide).map(({ at, long }, i): Solid => ({ part: i ? 'side' : 'belt', shape: 'box', at: { ...at, z: height - DEEP }, size: [long, wide, DEEP] })),
    ...legsUnder(fork).map((at) => ({ ...leg(0, wide, height - DEEP), at })),
  ];
}

/** A wall only opens for what goes right through it, so each reaches past the ends of its deck; that to the side begins well inside the main one, for walls that cross where they part. */
export function opened(fork: Fork, { width, height }: ForkSet): Solid[] {
  const wide = width + 2 * SIDE;
  return decks(fork, wide).map(({ at, long }, i) => ({ ...opening(0, long + (i ? 0.75 : 0.5), wide, height), at: out(at, upon(0, i ? -0.125 : 0)) }));
}
