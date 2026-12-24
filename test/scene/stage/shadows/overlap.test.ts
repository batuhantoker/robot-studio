/** What two convex solids share. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { cornersOf, shared } from '@/scene/stage/shadows/overlap';

const cube = (x: number, half: number) => new THREE.Box3(new THREE.Vector3(x - half, -half, -half), new THREE.Vector3(x + half, half, half));
const round = (points: THREE.Vector3[]) => new THREE.Box3().setFromPoints(points);

it('is found for boxes that overlap, one inside the other too, and is nothing for two that are apart', () => {
  const both = round(shared(cornersOf(cube(0, 1)), cornersOf(cube(1.5, 1))));
  expect([both.min.toArray(), both.max.toArray()]).toEqual([[0.5, -1, -1], [1, 1, 1]]);
  for (const [a, b] of [[1, 3], [3, 1]]) expect(round(shared(cornersOf(cube(0, a)), cornersOf(cube(0, b)))).equals(cube(0, 1))).toBe(true);
  expect(shared(cornersOf(cube(0, 1)), cornersOf(cube(3, 1)))).toEqual([]);
});

it('ends where a slanted face cuts through a box', () => {
  const slanted = cornersOf(cube(0, 1)).map((p) => p.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 4));
  const { min, max } = round(shared(slanted, cornersOf(cube(2, 1))));
  expect([min.x, max.x]).toEqual([1, expect.closeTo(Math.SQRT2, 9)]);
  expect([min.y, max.y]).toEqual([expect.closeTo(1 - Math.SQRT2, 9), expect.closeTo(Math.SQRT2 - 1, 9)]);
});
