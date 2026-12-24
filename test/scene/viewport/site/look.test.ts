/** Ways of looking: as near as still shows everything, and the way from one to another. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DOWN, LENS, alike, axes, between, corners, eyeOf, fitted, lookFrom, sees } from '@/scene/viewport/site/look';

const PLACE = corners(new THREE.Box3(new THREE.Vector3(-10, -3, 0), new THREE.Vector3(12, 4, 2.5))), FRAME = { wide: 1.6, high: 1 };
/** How far each point reaches towards the edges of the frame, across and up, with its sign. */
function spread(look: ReturnType<typeof fitted>, frame = FRAME): [number[], number[]] {
  const [right, up, back] = axes(look), eye = eyeOf(look), seen = PLACE.map((p) => p.clone().sub(eye)), deep = seen.map((p) => -p.dot(back) * look.lens);
  return [seen.map((p, i) => p.dot(right) / (deep[i] * frame.wide)), seen.map((p, i) => p.dot(up) / (deep[i] * frame.high))];
}

describe('fitted to the frame', () => {
  it.each([[-0.8, 0.6], [2.5, 0.1], [0.3, 1.2], [-Math.PI / 2, DOWN]])('from %f, %f up, all is in it, about in the middle, and as large as it can be', (turn, lift) => {
    for (const frame of [FRAME, { wide: 0.46, high: 0.24 }]) {
      const look = fitted(PLACE, { turn, lift, lens: LENS }, frame), all = spread(look, frame);
      expect(sees(look, PLACE, frame)).toBe(true);
      expect(Math.max(...all.flat().map(Math.abs))).toBeCloseTo(0.88, 6);
      for (const axis of all) expect(Math.abs(Math.max(...axis) + Math.min(...axis)) / 2).toBeLessThan(0.07);
    }
  });
});

it('is read from where the camera is and what it looks at', () => {
  const look = { target: new THREE.Vector3(3, -1, 0.7), turn: 2.2, lift: 0.4, size: 5, lens: LENS }, back = lookFrom(eyeOf(look), look.target, LENS);
  expect([back.turn, back.lift, back.size]).toEqual([2.2, 0.4, 5].map((v) => expect.closeTo(v, 9)));
  expect(alike(look, back)).toBe(true);
  expect(alike(look, { ...look, turn: 2.3 })).toBe(false);
});

it('goes the short way round, and nearer by the same share in each part of the way', () => {
  const a = { target: new THREE.Vector3(), turn: 3, lift: 0.2, size: 1, lens: LENS }, b = { ...a, turn: -3, size: 16 };
  expect(Math.abs(between(a, b, 0.5).turn)).toBeCloseTo(Math.PI, 9);
  expect(between(a, b, 0.5).size).toBeCloseTo(4, 9);
  expect([between(a, b, 0).size, between(a, b, 1).size]).toEqual([1, 16]);
});

it('has +y up the picture straight from above', () => {
  const [right, up, back] = axes({ turn: -Math.PI / 2, lift: DOWN });
  expect([right.x, up.y, back.z]).toEqual([1, 1, 1].map((v) => expect.closeTo(v, 8)));
});
