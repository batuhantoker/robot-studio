/** Rounded rectangular bodies in two halves, and the slabs that close them. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { type Casing, casingHalf, casingSlab, lobes } from '@/cad/parts/shapes/casing';

const BODY: Casing = { wide: 0.06, deep: 0.08, round: 0.015, wall: 0.004, back: -0.01 };
const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);

describe('a casing', () => {
  it('parts in the middle into halves that together are as large as it is', () => {
    const [right, left] = ([1, -1] as const).map((side) => box(casingHalf(BODY, 0.01, 0.05, side)));
    expect(right.min.x).toBeGreaterThan(-1e-4);
    expect(left.max.x).toBeLessThan(1e-4);
    const all = right.clone().union(left), size = all.getSize(new THREE.Vector3()), middle = all.getCenter(new THREE.Vector3());
    [BODY.wide, 0.04, BODY.deep].forEach((v, k) => expect(size.getComponent(k)).toBeCloseTo(v, 4));
    expect(middle.z).toBeCloseTo(BODY.back, 4);
    expect(middle.y).toBeCloseTo(0.03, 6);
  });

  it('closes with a slab of the same outline', () => {
    const size = box(casingSlab(BODY, 0, 0.005, 0.01)).getSize(new THREE.Vector3());
    [BODY.wide, 0.005, BODY.deep].forEach((v, k) => expect(size.getComponent(k)).toBeCloseTo(v, 4));
  });
});

describe('an outline round two circles', () => {
  it('goes round the outside of both', () => {
    const pts = lobes(0.03, 0.02, 0.07).getPoints(24), ys = pts.map((p) => p.y);
    expect(Math.min(...ys)).toBeCloseTo(-0.03, 4);
    expect(Math.max(...ys)).toBeCloseTo(0.09, 4);
    for (const p of pts) expect(Math.min(p.length() - 0.03, p.distanceTo(new THREE.Vector2(0, 0.07)) - 0.02)).toBeGreaterThan(-1e-3);
  });
});
