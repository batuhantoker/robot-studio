/** The marks where a robot meets the floor follow it, and aren't worked out again while it stands still. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { solids } from '@/cad/common/lowest';
import { tag } from '@/cad/common/part';
import { GroundContactOverlay } from '@/scene/overlays/contact/overlay';

const root = new THREE.Group(), marks = new GroundContactOverlay();
const part = (x: number, z: number) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  mesh.position.set(x, 0, z);
  tag(mesh, { label: 'part', layer: 'housing', material: 'paint' });
  root.add(mesh);
  return mesh;
};
const foot = part(0, 0.5), arm = part(3, 2);
const rings = (marks.group.children[1] as THREE.Mesh).geometry, corners = () => rings.attributes.position as THREE.BufferAttribute;

/** Where the ring round what rests on the floor begins and ends, along x, and whether that was worked out just now. */
function look(scale = 1) {
  const before = corners().version;
  root.updateMatrixWorld(true);
  marks.update(solids(root), 0, scale);
  const { array, version } = corners(), xs = Array.from({ length: rings.drawRange.count }, (_, i) => array[3 * i]);
  return { from: Math.min(...xs), to: Math.max(...xs), corners: xs.length, anew: version > before };
}

it('leaves the marks alone until something near the floor moves', () => {
  const first = look();
  expect([first.anew, first.from < -0.5, first.to > 0.5]).toEqual([true, true, true]);
  arm.position.x = 5;
  expect(look()).toEqual({ ...first, anew: false });
  foot.position.x = 1;
  const moved = look();
  expect(moved.anew).toBe(true);
  expect(moved.from).toBeCloseTo(first.from + 1, 5);
});

it('marks what comes down, what goes up again, what changes its shape and how large it is drawn', () => {
  const one = look();
  arm.position.z = 0.5;
  expect(look().corners).toBeGreaterThan(one.corners);
  arm.position.z = 2;
  expect(look()).toEqual({ ...one, anew: true });
  foot.geometry.attributes.position.needsUpdate = true;
  expect(look().anew).toBe(true);
  expect(look(2).to).toBeGreaterThan(one.to);
  foot.position.z = 3;
  expect(look(2).corners).toBe(0);
});
