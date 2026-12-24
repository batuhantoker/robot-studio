/** The outlines of two robots on one stage. */
import * as THREE from 'three';
import { afterAll, expect, it, vi } from 'vitest';
import { part } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import { Cutaway } from '@/scene/teardown/cutaway';

const mats = new MaterialSet();
afterAll(() => mats.dispose());

function robot() {
  const root = new THREE.Group();
  root.add(part(new THREE.BoxGeometry(1, 1, 1), mats, 'shell', { label: 'Casting', layer: 'housing' }));
  const cutaway = new Cutaway(root, 'procedural');
  return { cutaway, ink: cutaway['ink'][0].material as THREE.Material };
}

it('are cut, and freed, with their own robot', () => {
  const [a, b] = [robot(), robot()], freed = vi.fn();
  b.ink.addEventListener('dispose', freed);
  a.cutaway.apply('section', null);
  b.cutaway.apply('solid', null);
  expect(a.ink.clippingPlanes).toHaveLength(1);
  expect(b.ink.clippingPlanes ?? []).toHaveLength(0);
  a.cutaway.dispose();
  expect(freed).not.toHaveBeenCalled();
  b.cutaway.dispose();
  expect(freed).toHaveBeenCalledTimes(1);
});
