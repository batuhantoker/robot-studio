/** A belt that takes goods round a corner, between rails. */
import { flat, out } from '../frames';
import type { Kind, Solid } from '../kind';
import type { Pose, Spot } from '../types';
import { DEEP, FIELDS, SIDE, leg, legsOf, opening, said } from './belt';
import { type Bend, type CurveSet, bendOf } from './parts/bend';
import { fits, guide, lieOn, lying, over, refused } from './parts/rails';
import { type Ride, join, keep, layOn, ride, room, settle } from './parts/ride';

export interface CurveMemory {
  rides: Ride[];
  /** How far the belt has run along its middle (m). */
  ran: number;
  moving: boolean;
  /** Why the next good can't come in. */
  refused: string;
}

/** No piece of its deck turns further than this. */
const PIECE = Math.PI / 8;
const GOING = { port: 'out' };

/** Where its legs stand; a very short one has only one pair. */
export const legsOn = ({ length, at }: Bend): Pose[] => (length < 0.4 ? [0] : legsOf(length)).map((x) => ({ ...at(x + length / 2), z: 0 }));

/** Pieces of floor under its deck, `wide` across, that end where its ports are. */
function pieces(bend: Bend, wide: number): { at: Spot; long: number }[] {
  const n = Math.max(2, Math.ceil(Math.abs(bend.turn) / PIECE - 1e-9)), long = 2 * (bend.radius + wide / 2) * Math.tan(Math.abs(bend.turn) / n / 2);
  return Array.from({ length: n + 1 }, (_, i) => {
    const cut = i % n ? 0 : i ? -1 : 1;
    return { at: out(bend.at((bend.length * i) / n), flat((cut * long) / 4)), long: cut ? long / 2 : long };
  });
}

export const curve: Kind<CurveSet, CurveMemory> = {
  id: 'curve',
  group: 'belts',
  label: 'Curve',
  hint: 'Takes a line round a corner',
  fields: {
    angle: { type: 'choice', label: 'Angle', options: ['30', '45', '60', '90', '180'].map((a) => [a, `${a}°`] as const), start: '90' },
    side: { type: 'choice', label: 'Side', options: [['left', 'Left'], ['right', 'Right']], start: 'left' },
    radius: { type: 'number', label: 'Inner radius', min: 0.4, max: 1.5, step: 0.05, start: 0.8, unit: 'm' },
    width: FIELDS.width,
    height: FIELDS.height,
    speed: FIELDS.speed,
  },
  solids({ set }): Solid[] {
    const bend = bendOf(set), wide = set.width + 2 * SIDE;
    return [
      ...pieces(bend, wide).map(({ at, long }): Solid => ({ part: 'belt', shape: 'box', at: { ...at, z: set.height - DEEP }, size: [long, wide, DEEP], top: true })),
      ...legsOn(bend).map((at) => ({ ...leg(0, wide, set.height - DEEP), at })),
    ];
  },
  ports({ set }) {
    const bend = bendOf(set);
    return [{ id: 'in', way: 'in', at: bend.at(0), width: set.width }, { id: 'out', way: 'out', at: bend.at(bend.length), width: set.width }];
  },
  // A wall only opens for what goes right through it, so each reaches past the ends of its piece.
  opens({ set }) {
    const wide = set.width + 2 * SIDE;
    return pieces(bendOf(set), wide).map(({ at, long }) => ({ ...opening(0, long + 0.5, wide, set.height), at: { ...at, z: 0 } }));
  },
  // Round its outside from the end back to the start; inside too where there is room for someone.
  stands({ set: { width, radius: least }, set }) {
    const bend = bendOf(set), hand = Math.sign(bend.turn), n = Math.ceil(((bend.radius + width / 2) * Math.abs(bend.turn)) / 0.7);
    const sides = [1, ...(least >= 0.8 ? [-1] : [])];
    return Array.from({ length: n }, (_, i) => bend.length * (1 - (i + 0.5) / n)).flatMap((s) => sides.map((o) => {
      const { x, y, yaw } = out(bend.at(s), flat(0, -o * hand * (width / 2 + 0.4), (o * hand * Math.PI) / 2));
      return { x, y, yaw };
    }));
  },
  nests({ set }) {
    const bend = bendOf(set), n = Math.floor(bend.length / 0.1);
    return Array.from({ length: n }, (_, i) => bend.at((bend.length * (i + 0.5)) / n));
  },
  runs: {
    start: () => ({ rides: [], ran: 0, moving: false, refused: '' }),
    step(now) {
      const { set } = now.it, m = now.m, bend = bendOf(set), run = ride(now, m.rides, bend, set.speed * now.dt, GOING);
      m.moving = run > 0;
      m.ran = (m.ran + run) % 1000;
      m.refused = refused(now, 'in', set.width);
      for (const good of now.goods()) {
        const r = m.rides.find((o) => o.good === good.id);
        if (!r) continue;
        guide(r, good, set.width, run);
        good.at = lieOn(bend, r);
      }
    },
    room(now, port, good) {
      const { set } = now.it, lies = lying(now, port, good), free = room(now, now.m.rides, bendOf(set), GOING, good, lies);
      return fits(good, lies, set.width) ? free : Math.min(free, 0);
    },
    enter: (now, good, _port, over) => join(now.m.rides, bendOf(now.it.set), good, over),
    lay(now, good, at) {
      const { width } = now.it.set, bend = bendOf(now.it.set), pose = layOn(now, now.m.rides, bend, width, good, at), lies: Ride[] = [];
      if (pose) settle(lies, bend, { ...good, at: pose });
      return lies.every((r) => over(good, r, width) <= 0) ? pose : null;
    },
    laid: (now, good) => settle(now.m.rides, bendOf(now.it.set), good),
    says: ({ rides, moving, refused }) => (refused ? { state: 'blocked', text: refused, wrong: true } : said(rides.length, moving)),
    adapt(now) {
      const { set } = now.it, m = now.m;
      for (const good of now.goods()) if (m.rides.some((r) => r.good === good.id && !fits(good, r, set.width))) now.drop(good);
      keep(now, m.rides, bendOf(set), GOING);
    },
  },
};
