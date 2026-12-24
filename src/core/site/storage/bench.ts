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
  stands: ({ set: { depth } }) => [{ x: depth / 2 + 0.35, y: 0, yaw: Math.PI }],
};
