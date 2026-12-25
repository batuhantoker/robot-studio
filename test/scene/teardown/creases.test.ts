/** The creased edges of a shape, against those three finds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { creasedEdges } from '@/scene/teardown/creases';

const lines = (g: THREE.BufferGeometry) => Array.from(g.attributes.position.array), three = (g: THREE.BufferGeometry, angle: number) => lines(new THREE.EdgesGeometry(g, angle));

describe('the edges of a shape', () => {
  const open = new THREE.CylinderGeometry(0.1, 0.2, 0.3, 24, 3, true), knot = new THREE.TorusKnotGeometry(0.2, 0.06, 90, 12);
  it.each([
    ['a box', new THREE.BoxGeometry(0.2, 0.3, 0.4)], ['one without shared corners', new THREE.BoxGeometry(0.2, 0.3, 0.4).toNonIndexed()], ['a pipe that is open', open], ['a knot', knot],
    ['one with corners that lie together', new THREE.SphereGeometry(0.1, 16, 8)], ['a flat one', new THREE.PlaneGeometry(1, 1, 5, 5)],
  ])('are those three finds, one by one: %s', (_, g) => {
    for (const angle of [1, 10, 35, 80]) expect(lines(creasedEdges(g, angle))).toEqual(three(g, angle));
  });

  it('are found in a buffer it shares with other things as well', () => {
    const box = new THREE.BoxGeometry(0.2, 0.3, 0.4).toNonIndexed(), p = box.attributes.position, shared = new THREE.InterleavedBuffer(new Float32Array(5 * p.count), 5);
    for (let i = 0; i < p.count; i++) shared.array.set([p.getX(i), p.getY(i), p.getZ(i), 7, 7], 5 * i);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.InterleavedBufferAttribute(shared, 3, 0));
    expect(lines(creasedEdges(g, 35))).toEqual(three(box, 35));
  });

  it('are none where there is nothing', () => {
    expect(lines(creasedEdges(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)), 35))).toEqual([]);
  });
});
