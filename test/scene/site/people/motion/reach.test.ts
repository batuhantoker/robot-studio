/** Hands go where the memory has them, with a body that bends as far as it takes. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { standing } from '@/core/site/people/person';
import { handPlace } from '@/scene/site/people/body/hand';
import { LOOKS } from '@/scene/site/people/looks';
import { Watched, walks } from '../watch';

/** The middle of a palm, on its skin, in the frame of the person. */
function palm(w: Watched, look: number, side: 'left' | 'right'): THREE.Vector3 {
  const bone = w.bone(`${side} hand`), sign = side === 'left' ? 1 : -1, [x, y, z] = handPlace(LOOKS[look - 1].body)([0.07, 0, 0.016]);
  // Bones are bound where their joints are, turned as the person is.
  const joint = handPlace(LOOKS[look - 1].body)([0, 0, 0]);
  return new THREE.Vector3(x - joint[0], sign * (y - joint[1]), z - joint[2]).applyQuaternion(bone.quaternion).add(bone.position);
}

/** How far the hands are from their two places, the worse of the two (m). */
const off = (w: Watched, look: number, [x, y, z]: Vec3, apart: number): number =>
  Math.max(palm(w, look, 'left').distanceTo(new THREE.Vector3(x, y + apart / 2, z)), palm(w, look, 'right').distanceTo(new THREE.Vector3(x, y - apart / 2, z)));

describe.each([3, 4])('person %i', (look) => {
  it.each<[string, Vec3, number]>([
    ['a carton in front of the belly', [0.33, 0, 1.03], 0.4], ['a small part', [0.4, 0, 1.05], 0.06], ['a carton on a bench', [0.55, 0, 0.98], 0.4], ['a tote on the floor', [0.42, 0, 0.2], 0.4],
    ['a low shelf', [0.5, 0, 0.55], 0.3], ['a panel aside', [0.45, 0.15, 1.2], 0.2], ['a high shelf', [0.4, 0, 1.6], 0.3], ['the far side of a bench', [0.74, 0, 0.95], 0.2],
  ])('has the hands at %s', (_, hands, apart) => {
    const w = new Watched(look, { ...standing(), hands, apart }).go(1);
    expect(off(w, look, hands, apart)).toBeLessThan(0.015);
    for (const side of ['left', 'right']) expect(w.bent(`${side} upperArm`, `${side} forearm`, `${side} hand`)).toBeGreaterThan(8);
  });
});

it('bends for what is low, and stays upright for what is near', () => {
  const lean = (hands: Vec3) => {
    const w = new Watched(1, { ...standing(), hands, apart: 0.4 }).go(1), chest = w.joint('neck').sub(w.joint('hips'));
    return { ahead: Math.atan2(chest.x, chest.z), hips: w.joint('hips').z };
  };
  const [near, low] = [lean([0.33, 0, 1.03]), lean([0.42, 0, 0.2])];
  expect(Math.abs(near.ahead)).toBeLessThan(0.2);
  expect(low.ahead).toBeGreaterThan(0.6);
  expect(near.hips - low.hips).toBeGreaterThan(0.15);
});

it('stretches toward what is out of reach', () => {
  const w = new Watched(1, { ...standing(), hands: [3, 0, 1], apart: 0.3 }).go(1), hand = palm(w, 1, 'left');
  expect([hand.x > 0.6, hand.x < 1.6, Number.isFinite(hand.z)]).toEqual([true, true, true]);
});

it('goes over to something and lets go of it in about a third of a second', () => {
  const at: Vec3 = [0.5, 0, 0.98], w = new Watched(1).go(1), hung = palm(w, 1, 'left');
  w.m.hands = at;
  w.m.apart = 0.4;
  w.go(0.1);
  expect(off(w, 1, at, 0.4)).toBeGreaterThan(0.1);
  w.go(0.3);
  expect(off(w, 1, at, 0.4)).toBeLessThan(0.015);
  w.m.hands = null;
  w.m.apart = 0;
  w.go(0.1);
  expect(off(w, 1, at, 0.4)).toBeLessThan(0.4);
  expect(palm(w, 1, 'left').distanceTo(hung)).toBeGreaterThan(0.1);
  w.go(0.3);
  expect(palm(w, 1, 'left').distanceTo(hung)).toBeLessThan(0.03);
});

it('holds what is carried still while walking', () => {
  const at: Vec3 = [0.33, 0, 1.03], w = new Watched(1, { ...standing(), hands: at, apart: 0.4 });
  let worst = 0;
  w.go(1).go(4, walks(1.1), () => (worst = Math.max(worst, off(w, 1, at, 0.4))));
  expect(worst).toBeLessThan(0.015);
});

it('has busy hands near their work, moving, at no hasty speed', () => {
  const at: Vec3 = [0.5, 0, 0.95], w = new Watched(1, { ...standing(), hands: at, does: 'works' }).go(1), was = new THREE.Vector3().copy(palm(w, 1, 'right'));
  let far = 0, fast = 0, way = 0;
  w.go(10, () => {}, () => {
    const now = palm(w, 1, 'right'), by = now.distanceTo(was);
    far = Math.max(far, now.distanceTo(new THREE.Vector3(at[0], at[1] - 0.11, at[2])));
    fast = Math.max(fast, by * 60);
    way += by;
    was.copy(now);
  });
  expect([far < 0.12, fast < 0.8, way > 0.3]).toEqual([true, true, true]);
});
