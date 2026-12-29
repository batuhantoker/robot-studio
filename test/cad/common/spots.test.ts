/** Corners that lie together are one, however the shape keeps them. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cornersOf, spotsOf } from '@/cad/common/spots';

describe('the spots of a shape', () => {
  it('are numbered as they come, one for all corners that lie together', () => {
    expect([...spotsOf([0, 0, 0, 1, 0, 0, 0, 0, 0.00001, 0, 2, 0, 1, 0, 0], 1e4)]).toEqual([0, 1, 0, 2, 1]);
    expect([...spotsOf([0, 0, 0, 1, 0, 0, 0, 0, 0.00001], 1e5)]).toEqual([0, 1, 2]);
  });

  it('are the same on either side of the middle, where a number is a little more or less than nothing', () => {
    expect([...spotsOf([1e-7, 1, -1e-7, -1e-7, 1, 1e-7], 1e5)]).toEqual([0, 0]);
  });

  it('are as many as the places, among a lot of corners', () => {
    const ball = new THREE.SphereGeometry(1, 40, 30).toNonIndexed(), at = cornersOf(ball.attributes.position), places = new Set(Array.from({ length: at.length / 3 }, (_, i) => [0, 1, 2].map((k) => Math.round(at[3 * i + k] * 1e4) + 0).join()));
    expect(new Set(spotsOf(at, 1e4)).size).toBe(places.size);
  });

  it('are read out of shapes that keep other things between their corners', () => {
    const both = new THREE.InterleavedBuffer(new Float32Array([1, 2, 3, 9, 4, 5, 6, 9]), 4), small = new THREE.BufferAttribute(new Int8Array([127, 0, -127]), 3, true);
    expect([new THREE.InterleavedBufferAttribute(both, 3, 0), small].map((p) => Array.from(cornersOf(p)))).toEqual([[1, 2, 3, 4, 5, 6], [1, 0, -1]]);
  });
});
