/** What each gripper is given to handle: it has to go into the open tool and be held where that closes. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MaterialSet } from '@/cad/materials/library';
import { EFFECTOR_BUILDERS } from '@/cad/registry/effectors';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import { taskObject } from '@/core/task/objects';

const SIZES = [0.02, 0.04, 0.1];
const all = EFFECTOR_LIST.flatMap(({ kind }) => SIZES.map((size) => {
  const { grip, reach } = EFFECTOR_BUILDERS[kind]({ mats: new MaterialSet(), flange: new THREE.Vector3(), tip: new THREE.Vector3(), approach: new THREE.Vector3(0, 1, 0), size, payload: 0 });
  return { kind, size, reach, grip, object: grip && taskObject(kind, size, grip) };
}));

describe('the object a gripper handles', () => {
  it('is there for every tool that grips, whatever its size', () => {
    for (const { kind, grip, object } of all) expect(!!object, kind).toBe(!!grip);
  });

  it('goes between the open jaws and is held at an opening they reach', () => {
    for (const { kind, grip, object } of all) {
      if (!grip || !object || grip.takes === 'top' || kind === 'suction') continue;
      expect(object.open, kind).toBeGreaterThan(object.size[0]);
      expect(object.open, kind).toBeLessThanOrEqual(grip.max);
      expect(object.hold, kind).toBeGreaterThanOrEqual(grip.min);
      expect(object.hold, kind).toBeLessThanOrEqual(object.size[0] + 1e-9);
    }
  });

  it('is held low enough to be well in the jaws, or by its top', () => {
    for (const { kind, grip, object } of all) {
      if (!grip || !object) continue;
      if (grip.takes === 'top' || kind === 'suction') expect(object.graspZ, kind).toBe(object.size[2]);
      else {
        expect(object.graspZ, kind).toBeLessThan(object.size[2] / 2);
        // Its top stays clear of the tool's body.
        if (grip.deep) expect(object.size[2] - object.graspZ, kind).toBeLessThanOrEqual(grip.deep);
      }
    }
  });

  it('lies under all the cups or poles that are to hold it', () => {
    for (const { kind, grip, object } of all) {
      for (const [x, z, r] of (object && grip?.cups) || []) {
        expect(Math.abs(x) + r, kind).toBeLessThanOrEqual(object!.size[0] / 2);
        expect(Math.abs(z) + r, kind).toBeLessThanOrEqual(object!.size[1] / 2);
      }
    }
  });

  it('is a tomato in a small soft gripper and a pumpkin in a big one', () => {
    const [small, , big] = all.filter((e) => e.kind === 'soft_gripper').map((e) => e.object!.kind);
    expect([small, big]).toEqual(['tomato', 'pumpkin']);
  });
});
