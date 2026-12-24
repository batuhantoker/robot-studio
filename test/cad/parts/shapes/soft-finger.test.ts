/** Soft fingers bend into one arc that ends where the gripper asks. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bendFor, softFingers, tipDepth } from '@/cad/parts/shapes/soft-finger';

const SHAPE = { root: 0.033, long: 0.075, lean: 0.34 };

describe('soft fingers', () => {
  it('bend further the closer their tips are to be', () => {
    const bends = [0.12, 0.09, 0.06, 0.03].map((gap) => bendFor(SHAPE, gap));
    expect(bends).toEqual([...bends].sort((a, b) => a - b));
    expect(bends[0]).toBeLessThan(bends[3]);
  });

  it('reach deepest when they are straight, and never further than they are long', () => {
    const straight = 2 * (SHAPE.root + SHAPE.long * Math.sin(SHAPE.lean));
    expect(bendFor(SHAPE, straight)).toBeCloseTo(0, 3);
    expect(tipDepth(SHAPE, straight)).toBeCloseTo(SHAPE.long * Math.cos(SHAPE.lean), 5);
    for (const gap of [0.03, 0.06, 0.1]) expect(tipDepth(SHAPE, gap)).toBeLessThan(SHAPE.long);
  });

  it('close each pair to its own opening', () => {
    const { mesh, set } = softFingers(new THREE.MeshBasicMaterial(), { ...SHAPE, from: 0, s: 0.04 }, { label: 'Finger', layer: 'structure', explode: new THREE.Vector3() });
    set(0.03, 0.09);
    const at = new THREE.Vector3(), m = new THREE.Matrix4(), tips = [0, 1, 2, 3].map((finger) => {
      mesh.getMatrixAt(finger * 10 + 9, m);
      return at.setFromMatrixPosition(m).clone();
    });
    // The first and third face each other along x, the others along z; a rib's middle is just short of the tip.
    expect(Math.abs(tips[0].x - tips[2].x)).toBeLessThan(Math.abs(tips[1].z - tips[3].z) - 0.04);
    expect(Math.abs(tips[0].z)).toBeLessThan(1e-9);
    expect(tips[0].x).toBeCloseTo(-tips[2].x, 9);
  });
});
