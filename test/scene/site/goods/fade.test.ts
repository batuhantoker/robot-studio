/** Goods that come and go: thinner step by step, and solid again as they were. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { drawGood } from '@/scene/site/goods/draw';
import { fade } from '@/scene/site/goods/fade';

const meshes = (o: THREE.Object3D) => { const all: THREE.Mesh[] = []; o.traverse((m) => void (m instanceof THREE.Mesh && all.push(m))); return all; };
const looks = (o: THREE.Object3D) => meshes(o).flatMap((m) => m.material as THREE.Material[] | THREE.Material);

it('is seen through more and more, casts no shadow once it is thin, and is gone at the end', () => {
  const box = drawGood({ what: 'carton', done: ['sealed'] }), was = looks(box), opaque = was.map((m) => m.opacity), shade = meshes(box).map((m) => m.castShadow);
  fade(box, 0.7);
  looks(box).forEach((m, i) => expect([m.transparent, m.opacity]).toEqual([true, expect.closeTo(0.7 * opaque[i], 6)]));
  expect(meshes(box).map((m) => m.castShadow)).toEqual(shade);
  fade(box, 0.3);
  expect([box.visible, meshes(box).some((m) => m.castShadow)]).toEqual([true, false]);
  fade(box, 0);
  expect(box.visible).toBe(false);
  fade(box);
  expect([box.visible, looks(box), meshes(box).map((m) => m.castShadow)]).toEqual([true, was, shade]);
  // What others are made of is left as it was.
  expect(was.map((m) => m.opacity)).toEqual(opaque);
});

it('shares what it is made of on the way with all that fade alike', () => {
  const [a, b] = [drawGood({ what: 'carton', done: [] }), drawGood({ what: 'carton', done: [] })];
  for (const o of [a, b]) fade(o, 0.52);
  expect(looks(a)).toEqual(looks(b));
  const half = looks(a);
  fade(a, 0.49);
  expect(looks(a)).toEqual(half);
});
