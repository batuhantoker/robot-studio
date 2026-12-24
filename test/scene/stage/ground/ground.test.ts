/** The floor of a built stage: what of it is drawn, in which order, and how far. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createGround } from '@/scene/stage/ground/ground';
import { BACKDROPS, type FloorId } from '@/scene/stage/surroundings';

const LAYERS = ['tone', 'mirror', 'pattern', 'shadow'] as const;
function laid(floor: FloorId) {
  const ground = createGround(), [tone, mirror, pattern, shadow] = ground.group.children as THREE.Mesh[], all = { tone, mirror, pattern, shadow };
  ground.apply(BACKDROPS.studio, floor);
  return { ground, all, seen: () => LAYERS.filter((name) => all[name].visible) };
}

it('has what each floor is made of', () => {
  const seen = Object.fromEntries((['grid', 'tiles', 'polished', 'none'] as const).map((id) => [id, laid(id).seen()]));
  expect(seen).toEqual({ grid: ['tone', 'pattern', 'shadow'], tiles: ['tone', 'pattern', 'shadow'], polished: ['tone', 'mirror', 'shadow'], none: [] });
});

it('paints lines over the slab of a hall while the stage is worked on, and shadows over everything', () => {
  const { ground, all: { tone, mirror, pattern, shadow } } = laid('grid'), slab = [-1.6, -1.5], line = () => pattern.renderOrder;
  expect(line()).toBeLessThan(slab[0]);
  ground.measure(true);
  expect(line()).toBeGreaterThan(slab[0]);
  expect(line()).toBeLessThan(slab[1]);
  expect(Math.max(tone.renderOrder, mirror.renderOrder)).toBeLessThan(slab[0]);
  expect(shadow.renderOrder).toBe(-1);
  ground.measure(false);
  expect(line()).toBeLessThan(slab[0]);
});

it('takes shadows as far as the place goes', () => {
  const { ground, all: { shadow } } = laid('grid'), box = new THREE.Box3(new THREE.Vector3(-4, 1, 0), new THREE.Vector3(8, 6, 3));
  ground.cover(box);
  shadow.updateMatrixWorld(true);
  const { min, max } = new THREE.Box3().setFromObject(shadow);
  expect([min.x, min.y, max.x, max.y, min.z, max.z]).toEqual([-4, 1, 8, 6, 0, 0]);
});
