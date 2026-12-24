/** The box round solids is no larger than they are, whichever way they are turned. */
import { expect, it } from 'vitest';
import type { Solid } from '@/core/site/kind';
import { extent } from '@/scene/site/extent';

const solid = (x: number, y: number, z: number, yaw: number, size: Solid['size']): Solid => ({ part: 'p', shape: 'box', at: { x, y, z, yaw }, size });
const ends = (...all: Solid[]) => {
  const { min, max } = extent(all);
  return [...min.toArray(), ...max.toArray()].map((v) => Math.round(v * 1e6) / 1e6 + 0);
};

it('follows their turn, and holds all of them', () => {
  expect(ends(solid(1, 2, 0, 0, [4, 1, 0.9]))).toEqual([-1, 1.5, 0, 3, 2.5, 0.9]);
  expect(ends(solid(1, 2, 0, Math.PI / 2, [4, 1, 0.9]))).toEqual([0.5, 0, 0, 1.5, 4, 0.9]);
  expect(ends(solid(0, 0, 0.5, -Math.PI / 4, [Math.SQRT2, Math.SQRT2, 1]))).toEqual([-1, -1, 0.5, 1, 1, 1.5]);
  expect(ends(solid(1, 2, 0, 0, [4, 1, 0.9]), solid(-5, 0, 2, 0, [1, 1, 1]))).toEqual([-5.5, -0.5, 0, 3, 2.5, 3]);
  expect(extent([]).isEmpty()).toBe(true);
});
