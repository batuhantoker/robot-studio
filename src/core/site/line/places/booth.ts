/** The glass house that units are painted in: the line goes through its ends, and the light comes from its open roof. */
import { upon } from '../../frames';
import type { Kind, Solid } from '../../kind';
import { PRODUCT } from '../fields';
import { type LineSet, roomIn } from './size';

export type BoothSet = Pick<LineSet, 'product'> & { length: number; width: number; height: number };

/** How thick its walls are, how deep the frame of its roof with the lamps, and how much more room than a door's the way through its ends has (m). */
export const GLASS = { thick: 0.08, roof: 0.3, more: 0.2 };

/** How wide and how high the way through its ends is (m). */
export function throughOf(set: BoothSet): { open: number; over: number } {
  const { way } = roomIn(set);
  return { open: way.wide + 2 * GLASS.more, over: way.high + GLASS.more };
}

export const booth: Kind<BoothSet> = {
  id: 'booth',
  group: 'building',
  label: 'Paint booth',
  hint: 'A glass house around the place where robots paint',
  fields: {
    product: PRODUCT,
    length: { type: 'number', label: 'Length', min: 5.6, max: 20, step: 0.1, start: 8.4, unit: 'm' },
    width: { type: 'number', label: 'Width', min: 5, max: 14, step: 0.1, start: 7.6, unit: 'm' },
    height: { type: 'number', label: 'Height', min: 3.4, max: 8, step: 0.1, start: 4.6, unit: 'm' },
  },
  solids({ set }) {
    const { length, width, height } = set, { thick, roof } = GLASS, { open, over } = throughOf(set), high = height - roof, beside = (width - open) / 2;
    const wall = (x: number, y: number, z: number, l: number, w: number, h: number): Solid => ({ part: 'booth wall', shape: 'box', at: upon(z, x, y), size: [l, w, h] });
    return [
      ...[1, -1].map((s) => wall(0, (s * (width - thick)) / 2, 0, length, thick, high)),
      ...[1, -1].flatMap((e) => [
        ...[1, -1].map((s) => wall((e * (length - thick)) / 2, (s * (open + beside)) / 2, 0, thick, beside, high)),
        wall((e * (length - thick)) / 2, 0, over, thick, open, high - over),
      ]),
      { part: 'booth roof', shape: 'box', at: upon(high), size: [length, width, roof] },
    ];
  },
  grips: ({ set: { length, width } }) => [
    ...[1, -1].map((s, i) => ({ field: 'length', per: 1, at: { x: (s * length) / 2, y: 0, yaw: s > 0 ? 0 : Math.PI }, across: 1 - i })),
    ...[1, -1].map((s, i) => ({ field: 'width', per: 1, at: { x: 0, y: (s * width) / 2, yaw: (s * Math.PI) / 2 }, across: 3 - i })),
  ],
};
