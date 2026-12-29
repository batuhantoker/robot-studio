/** Shapes with each corner once: the same sides in the same places, seen from the same side. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { together, weld } from '@/scene/viewport/whole/weld';

const SHAPES: [string, THREE.BufferGeometry][] = [
  ['a box', new THREE.BoxGeometry(1, 2, 3)],
  ['loose triangles', new THREE.BoxGeometry(1, 2, 3).toNonIndexed()],
  ['a loose ball', new THREE.SphereGeometry(1, 24, 16).toNonIndexed()],
  ['a loose cone', new THREE.CylinderGeometry(1, 0.4, 2, 20).toNonIndexed()],
];

const at = (x: number, y: number, z: number) => new THREE.Matrix4().compose(new THREE.Vector3(3, -2, 1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -2)), new THREE.Vector3(x, y, z));
const PLACES: [string, THREE.Matrix4][] = [['as it is', new THREE.Matrix4()], ['turned', at(1, 1, 1)], ['stretched', at(2, 1, 0.5)], ['in a mirror', at(-1, 1, 1)]];

describe.each(SHAPES)('%s', (_, shape) => {
  it.each(PLACES)('%s', (_, by) => {
    const { place, way, index } = weld(shape, by), { position, normal } = shape.attributes, turn = new THREE.Matrix3().getNormalMatrix(by), mirrored = by.determinant() < 0;
    const count = shape.index?.count ?? position.count, its = (i: number) => shape.index?.getX(i) ?? i;
    expect(index).toHaveLength(count);
    for (let t = 0; t < count; t += 3) {
      const drawn = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(place, 3 * index[t + k])), faces = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(way, 3 * index[t + k]).divideScalar(32767));
      for (const k of [0, 1, 2]) {
        const i = its(t + (mirrored && k ? 3 - k : k));
        expect(drawn[k].distanceTo(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(by))).toBeLessThan(1e-6);
        expect(faces[k].distanceTo(new THREE.Vector3().fromBufferAttribute(normal, i).applyMatrix3(turn).normalize())).toBeLessThan(1e-4);
      }
      const out = new THREE.Triangle(...(drawn as [THREE.Vector3, THREE.Vector3, THREE.Vector3])).getNormal(new THREE.Vector3());
      // The triangles at the poles of a ball have no size.
      if (out.length() > 0.5) expect(out.dot(faces[0].add(faces[1]).add(faces[2]))).toBeGreaterThan(0);
    }
  });

  it('has no corner twice', () => {
    const { place, way } = weld(shape, new THREE.Matrix4()), all = Array.from({ length: place.length / 3 }, (_, i) => [...place.subarray(3 * i, 3 * i + 3), ...way.subarray(3 * i, 3 * i + 3)].join());
    expect(new Set(all).size).toBe(all.length);
  });
});

it('is a box with four corners to each side, however it came', () => {
  for (const [, shape] of SHAPES.slice(0, 2)) expect(weld(shape, new THREE.Matrix4()).place).toHaveLength(3 * 24);
});

describe('together', () => {
  const box = weld(new THREE.BoxGeometry(1, 1, 1), new THREE.Matrix4());

  it('keeps every triangle, and every corner with its part', () => {
    const one = together([{ part: 4, of: box }, { part: 2, of: box }]), { skinIndex, skinWeight, normal } = one.attributes;
    expect(one.index!.count).toBe(2 * box.index.length);
    for (let i = 0; i < one.index!.count; i++) expect(skinIndex.getX(one.index!.getX(i))).toBe(i < box.index.length ? 4 : 2);
    for (let i = 0; i < skinWeight.count; i++) expect([0, 1, 2, 3].map((k) => skinWeight.getComponent(i, k))).toEqual([1, 0, 0, 0]);
    expect(new THREE.Vector3().fromBufferAttribute(normal, 0).length()).toBeCloseTo(1, 4);
  });

  it('has room for more than 255 parts, and for more corners than two bytes count', () => {
    const many = together(Array.from({ length: 3000 }, (_, part) => ({ part, of: box }))), { skinIndex, position } = many.attributes, last = many.index!.getX(many.index!.count - 1);
    expect(position.count).toBe(3000 * 24);
    expect(last).toBeGreaterThan(65535);
    expect(skinIndex.getX(last)).toBe(2999);
  });
});
