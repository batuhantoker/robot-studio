/** Conveyors that turn, climb and meet, as far as joining them needs: their ends where the real ones have them, and a rough shape. Listed before the real ones, for of two kinds with one name the last counts. */
import { endsOf, upon } from '@/core/site/frames';
import type { Kind, NumberField, Port, Solid } from '@/core/site/kind';
import type { Pose } from '@/core/site/types';

const number = (label: string, min: number, max: number, step: number, start: number, unit: NumberField['unit'] = 'm'): NumberField => ({ type: 'number', label, min, max, step, start, unit });
const width = number('Width', 0.2, 1, 0.05, 0.6), height = number('Height', 0.3, 1.2, 0.05, 0.85), speed = number('Speed', 0.05, 1, 0.05, 0.3, 'm/s');
const angle = (...all: string[]) => ({ type: 'choice', label: 'Angle', options: all.map((a) => [a, `${a}°`] as const), start: all.at(-1)! }) as const;
const side = { type: 'choice', label: 'Side', options: [['left', 'Left'], ['right', 'Right']], start: 'left' } as const;

const deck = ({ x, y, z, yaw }: Pose, long: number, wide: number): Solid => ({ part: 'deck', shape: 'box', at: { x, y, z: z - 0.12, yaw }, size: [long, wide + 0.08, 0.12], top: true });
const port = (id: string, way: Port['way'], at: Pose, wide: number): Port => ({ id, way, at, width: wide });
const about = (id: string, label: string) => ({ id, group: 'belts', label, hint: 'Stands in for the real one' }) as const;

interface Turning {
  angle: string;
  side: string;
  width: number;
  height: number;
}

/** Along its middle, with the origin in the middle of the floor it takes up, so that its ends move when it gets wider. */
function bend({ angle: a, side: s, radius, width: w, height: z }: Turning & { radius: number }) {
  const turn = (Number(a) * Math.PI) / 180, hand = s === 'right' ? -1 : 1, r = radius + w / 2, half = w / 2 + 0.04;
  const x = -((r + half) * Math.sin(Math.min(turn, Math.PI / 2))) / 2, high = r - Math.cos(turn) * (turn > Math.PI / 2 ? r + half : r - half), y = (hand * (half - high)) / 2;
  return { turn, r, at: (t: number): Pose => ({ x: x + r * Math.sin(t), y: y + hand * r * (1 - Math.cos(t)), z, yaw: hand * t }) };
}

export const curve: Kind = {
  ...about('curve', 'Curve'),
  fields: { angle: angle('30', '45', '60', '180', '90'), side, radius: number('Inner radius', 0.4, 1.5, 0.05, 0.8), width, height, speed },
  solids({ set }) {
    const { turn, r, at } = bend(set), n = Math.ceil(turn / 0.4);
    return Array.from({ length: n }, (_, i) => deck(at(((i + 0.5) * turn) / n), (r * turn) / n, set.width));
  },
  ports({ set }) {
    const { turn, at } = bend(set);
    return [port('in', 'in', at(0), set.width), port('out', 'out', at(turn), set.width)];
  },
};

export const slope: Kind = {
  ...about('slope', 'Slope'),
  fields: { length: number('Length', 1.5, 6, 0.1, 2.5), width, height, rise: number('Rise', -0.9, 0.9, 0.05, 0.35), speed },
  solids: ({ set }) => [deck(upon(set.height), set.length, set.width)],
  ports({ set: { length, width: w, height: z, rise } }) {
    // It ends at a height that others have too.
    return [port('in', 'in', upon(z, -length / 2), w), port('out', 'out', upon(Math.min(Math.max(z + rise, 0.3), 1.2), length / 2), w)];
  },
  grips: ({ set: { length } }) => endsOf(length).map((at, i) => ({ field: 'length', per: 1, at, across: 1 - i })),
};

/** Straight on, and a second lane that comes in from the side or goes out to it. */
function fork(way: 'in' | 'out'): Pick<Kind, 'fields' | 'solids' | 'ports'> {
  const sign = way === 'in' ? -1 : 1, lanes = ({ angle: a, side: s, width: w, height: z }: Turning) => {
    const turn = (Number(a) * Math.PI) / 180, hand = s === 'right' ? -1 : 1, long = Math.round((1.2 + 2 * w) * 10) / 10, arm = long / 2;
    return { long, aside: upon(z, sign * arm * Math.cos(turn), hand * arm * Math.sin(turn), sign * hand * turn) };
  };
  return {
    fields: { angle: angle('30', '45'), side, width, height, speed },
    solids({ set }) {
      const { long, aside } = lanes(set);
      return [deck(upon(set.height), long, set.width), deck({ ...aside, x: aside.x / 2, y: aside.y / 2 }, long / 2, set.width)];
    },
    ports({ set }) {
      const { long, aside } = lanes(set), [into, on, off] = [port('in', 'in', upon(set.height, -long / 2), set.width), port('out', 'out', upon(set.height, long / 2), set.width), port('side', way, aside, set.width)];
      return way === 'in' ? [into, off, on] : [into, on, off];
    },
  };
}

export const merge: Kind = { ...about('merge', 'Merge'), ...fork('in') };
export const split: Kind = { ...about('split', 'Split'), ...fork('out') };

export const TURNS: readonly Kind[] = [curve, slope, merge, split];
