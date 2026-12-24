/** A workbench. */
import { upon } from '../frames';
import type { Kind, Solid } from '../kind';

interface Set extends Record<string, number> {
  length: number;
  depth: number;
  height: number;
}

const TOP = 0.04, LEG = 0.05;

export const bench: Kind<Set, undefined> = {
  id: 'bench',
  group: 'storage',
  label: 'Workbench',
  hint: 'A flat top to work on and set goods down',
  fields: {
    length: { type: 'number', label: 'Length', min: 0.6, max: 3, step: 0.1, start: 1.5, unit: 'm' },
    depth: { type: 'number', label: 'Depth', min: 0.4, max: 1.2, step: 0.05, start: 0.75, unit: 'm' },
    height: { type: 'number', label: 'Height', min: 0.6, max: 1.1, step: 0.05, start: 0.85, unit: 'm' },
  },
  solids: ({ set: { length, depth, height } }): Solid[] => [
    { part: 'top', shape: 'box', at: upon(height - TOP), size: [depth, length, TOP], top: true },
    ...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]): Solid => ({
      part: 'leg', shape: 'box', at: upon(0, (i * (depth - LEG)) / 2, (j * (length - LEG)) / 2), size: [LEG, LEG, height - TOP],
    })),
  ],
  grips: ({ set: { length } }) => [1, -1].map((s, i) => ({ field: 'length', per: 1, at: { x: 0, y: (s * length) / 2, yaw: (s * Math.PI) / 2 }, across: 1 - i })),
  // The middle first, then along the front, so that all of the top can be reached.
  stands({ set: { depth, length } }) {
    const n = Math.floor(length / 1.4);
    return Array.from({ length: 2 * n + 1 }, (_, i) => ({ x: depth / 2 + 0.35, y: Math.ceil(i / 2) * 0.7 * (i % 2 ? 1 : -1), yaw: Math.PI }));
  },
};
