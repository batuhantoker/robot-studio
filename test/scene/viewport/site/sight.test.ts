/** From which side something is seen past what stands round it. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { SIDE } from '@/scene/stage/fit';
import { openSide } from '@/scene/viewport/site/sight';

const points = [new THREE.Vector3(0, 0, 0.5), new THREE.Vector3(0.3, 0, 1), new THREE.Vector3(-0.3, 0, 1)];
/** A wall at `x` across all of the floor, so high. */
const wall = (x: number, high: number) => (eye: THREE.Vector3, p: THREE.Vector3) => {
  const u = (x - eye.x) / (p.x - eye.x);
  return u > 0 && u < 1 && eye.z + u * (p.z - eye.z) < high;
};

it('is the usual one where nothing stands in the way, or something on every side', () => {
  expect(openSide(SIDE, points, 5, () => false).toArray()).toEqual(SIDE.toArray());
  expect(openSide(SIDE, points, 5, () => true).toArray()).toEqual(SIDE.toArray());
});

it('is as little as it takes to the side or up, so that all is seen past a wall', () => {
  const middle = new THREE.Vector3(0, 0, 2.5 / 3), off = (hides: ReturnType<typeof wall>) => {
    const dir = openSide(SIDE, points, 5, hides), eye = middle.clone().addScaledVector(dir, 5);
    return { hidden: points.filter((p) => hides(eye, p)).length, turned: THREE.MathUtils.radToDeg(dir.angleTo(SIDE as THREE.Vector3)) };
  };
  const low = off(wall(1.2, 1.6)), high = off(wall(1.2, 9));
  expect([low.hidden, high.hidden]).toEqual([0, 0]);
  expect(low.turned).toBeLessThan(25);
  expect(high.turned).toBeLessThan(65);
});

it('puts up with a little in the way rather than turn all the way round', () => {
  const many = [0, 1, 2, 3].flatMap((i) => points.map((p) => p.clone().add(new THREE.Vector3(0, i / 10, 0)))), onlyFrom = (x: number) => (eye: THREE.Vector3, p: THREE.Vector3) => p === many[0] && eye.x > x;
  expect(openSide(SIDE, many, 5, onlyFrom(-4)).toArray()).toEqual(SIDE.toArray());
  expect(openSide(SIDE, many, 5, onlyFrom(2)).toArray()).not.toEqual(SIDE.toArray());
});
