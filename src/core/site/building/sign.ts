/** A safety sign, on a pole of its own or on a wall. */
import { upon } from '../frames';
import type { Kind, Solid } from '../kind';

export interface SignSet extends Record<string, number | string> {
  what: string;
  on: string;
  /** Of its longer side (m). */
  size: string;
  /** Of its middle above the floor (m). */
  height: number;
}

/** How thick a pole is, and how far the back of the plate is from its middle and from a wall (m). */
export const POLE = 0.06, OFF = { pole: 0.04, wall: 0.012 };
const DEEP = 0.02;

/** How high each is for its width; the others are as high as wide. */
const HIGH: Readonly<Record<string, number>> = { robot: Math.sqrt(3) / 2, left: 0.5, right: 0.5 };

/** Across and up (m). */
export const plateOf = ({ what, size }: SignSet): [wide: number, high: number] => [Number(size), Number(size) * (HIGH[what] ?? 1)];

/** A pole ends behind the plate, where even a triangle hides it. */
export const poleOf = (set: SignSet): number => set.height + 0.1 * plateOf(set)[1];

export const sign: Kind<SignSet, undefined> = {
  id: 'sign',
  group: 'building',
  label: 'Safety sign',
  hint: 'Says what to watch for, what to wear or where to go',
  fields: {
    what: {
      type: 'choice', label: 'It says', start: 'robot',
      options: [['robot', 'Robot at work'], ['entry', 'No entry'], ['helmet', 'Wear a helmet'], ['eyes', 'Eye wash'], ['left', 'Exit to the left'], ['right', 'Exit to the right']],
    },
    on: { type: 'choice', label: 'It is on', options: [['pole', 'A pole'], ['wall', 'A wall']], start: 'pole' },
    size: { type: 'choice', label: 'Size', options: [['0.2', '20 cm'], ['0.3', '30 cm'], ['0.4', '40 cm'], ['0.6', '60 cm']], start: '0.4' },
    height: { type: 'number', label: 'Height', hint: 'Of its middle above the floor', min: 0.8, max: 3, step: 0.1, start: 1.7, unit: 'm' },
  },
  solids({ set }) {
    const [wide, high] = plateOf(set), wall = set.on === 'wall';
    const plate: Solid = { part: 'sign', shape: 'box', at: upon(set.height - high / 2, (wall ? 0 : OFF.pole) + DEEP / 2), size: [DEEP, wide, high] };
    return wall ? [plate] : [{ part: 'pole', shape: 'drum', at: upon(0), size: [POLE, POLE, poleOf(set)] }, plate];
  },
};
