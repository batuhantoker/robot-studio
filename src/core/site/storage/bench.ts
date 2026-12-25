/** A workbench. */
import type { Vec3 } from '../../math/linear/vec';
import { upon } from '../frames';
import type { Kind, Solid } from '../kind';
import { rows } from '../run/lay';

export interface BenchSet extends Record<string, number | boolean> {
  length: number;
  depth: number;
  height: number;
  panel: boolean;
  lamp: boolean;
  vice: boolean;
}

export const TOP = 0.04, LEG = 0.05;
/** The shelf below: its thickness and its upper side (m), and how much of the depth it takes from the back, short of the feet of who stands there. */
export const SHELF = { thick: 0.018, high: 0.218, deep: 0.62 };
/** What it can have besides (m): a block of drawers under one end, a panel at the back, a lamp at one corner of that and a vice at the front. */
export const DRAWERS = { wide: 0.45, high: 0.4, from: 1.2 };
export const PANEL = { deep: 0.03, high: 0.8 };
export const LAMP = { arm: 0.06, high: 0.72, head: 0.2, out: 0.3, shade: 0.12 };
export const VICE = { size: [0.34, 0.16, 0.19] as Vec3, over: 0.09, aside: 0.2 };

export interface More {
  part: string;
  /** The middle of its underside. */
  at: Vec3;
  size: Vec3;
}

/** The boxes round what it has besides its top and legs. */
export function moreOf({ length, depth, height, panel, lamp, vice }: BenchSet): More[] {
  const back = -depth / 2 + (panel ? PANEL.deep : 0) + 0.05, side = length / 2 - 0.09;
  return [
    ...(length >= DRAWERS.from ? [{ part: 'drawers', at: [0, length / 2 - LEG - DRAWERS.wide / 2, height - TOP - DRAWERS.high] as Vec3, size: [depth - 2 * LEG, DRAWERS.wide, DRAWERS.high] as Vec3 }] : []),
    ...(panel ? [{ part: 'panel', at: [(PANEL.deep - depth) / 2, 0, height] as Vec3, size: [PANEL.deep, length, PANEL.high] as Vec3 }] : []),
    ...(lamp ? [
      { part: 'lamp', at: [back, side, height] as Vec3, size: [LAMP.arm, LAMP.arm, LAMP.high] as Vec3 },
      { part: 'lamp', at: [back + LAMP.out, side - 0.1, height + LAMP.high - LAMP.shade - 0.04] as Vec3, size: [LAMP.head, LAMP.head, LAMP.shade] as Vec3 },
    ] : []),
    ...(vice ? [{ part: 'vice', at: [depth / 2 + VICE.over - VICE.size[0] / 2, VICE.aside - length / 2, height] as Vec3, size: VICE.size }] : []),
  ];
}

/** The top is used this far from the front: no arm reaches further (m). */
const USED = 0.8;
/** The top with the beams that carry it. */
const slab = (length: number, depth: number, height: number, off = 0): Solid => ({ part: 'top', shape: 'box', at: upon(height - (TOP + LEG), off), size: [depth, length, TOP + LEG], top: true });
/** The shelf with the beam behind it. */
const shelf = (length: number, depth: number): Solid => ({ part: 'shelf', shape: 'box', at: upon(SHELF.high - SHELF.thick - LEG, (LEG + SHELF.deep * depth - depth) / 2), size: [SHELF.deep * depth + LEG, length, SHELF.thick + LEG] });

export const bench: Kind<BenchSet, undefined> = {
  id: 'bench',
  group: 'storage',
  label: 'Workbench',
  hint: 'A flat top to work on',
  fields: {
    length: { type: 'number', label: 'Length', min: 0.6, max: 3, step: 0.1, start: 1.5, unit: 'm' },
    depth: { type: 'number', label: 'Depth', min: 0.4, max: 1.2, step: 0.05, start: 0.75, unit: 'm' },
    height: { type: 'number', label: 'Height', min: 0.6, max: 1.1, step: 0.05, start: 0.85, unit: 'm' },
    panel: { type: 'switch', label: 'Tool panel', start: false },
    lamp: { type: 'switch', label: 'Lamp', start: false },
    vice: { type: 'switch', label: 'Vice', start: false },
  },
  solids: ({ set }): Solid[] => {
    const { length, depth, height } = set;
    return [
      slab(length, depth, height),
      shelf(length, depth),
      ...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]): Solid => ({
        part: 'leg', shape: 'box', at: upon(0, (i * (depth - LEG)) / 2, (j * (length - LEG)) / 2), size: [LEG, LEG, height - TOP],
      })),
      ...moreOf(set).map(({ part, at: [x, y, z], size }): Solid => ({ part, shape: 'box', at: upon(z, x, y), size })),
    ];
  },
  nests: ({ set: { length, depth, height } }, good) => rows([slab(length, Math.min(depth, USED), height, Math.max(0, depth - USED) / 2)], good),
  grips: ({ set: { length } }) => [1, -1].map((s, i) => ({ field: 'length', per: 1, at: { x: 0, y: (s * length) / 2, yaw: (s * Math.PI) / 2 }, across: 1 - i })),
  // The middle first, then along the front, so that all of the top can be reached.
  stands({ set: { depth, length } }) {
    const n = Math.floor(length / 1.4);
    return Array.from({ length: 2 * n + 1 }, (_, i) => ({ x: depth / 2 + 0.35, y: Math.ceil(i / 2) * 0.7 * (i % 2 ? 1 : -1), yaw: Math.PI }));
  },
};
