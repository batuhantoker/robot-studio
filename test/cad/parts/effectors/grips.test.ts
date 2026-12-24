/** The grippers that push, suck and pull: how wide they are drawn to open, and where they touch a part. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { partOf } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import type { Effector } from '@/cad/parts/effectors/types';
import { EFFECTOR_BUILDERS } from '@/cad/registry/effectors';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import { toolProduct } from '@/core/robot/effectors/products';
import type { EffectorKind } from '@/core/robot/schema/types';

/** Drawn with its approach along +y, as its builder draws it. */
function made(kind: EffectorKind, size: number): Effector {
  const e = EFFECTOR_BUILDERS[kind]({ mats: new MaterialSet(), flange: new THREE.Vector3(), tip: new THREE.Vector3(), approach: new THREE.Vector3(0, 1, 0), size, payload: 0 });
  e.group.updateMatrixWorld(true);
  return e;
}

function boxes(e: Effector, label: RegExp): THREE.Box3[] {
  const out: THREE.Box3[] = [];
  e.group.updateMatrixWorld(true);
  e.group.traverse((o) => (o as THREE.Mesh).isMesh && label.test(partOf(o)?.label ?? '') && out.push(new THREE.Box3().setFromObject(o, true)));
  return out;
}

/** The room between those on either side of the middle, along x or z. */
const between = (all: THREE.Box3[], k: 'x' | 'z') => {
  const mid = (b: THREE.Box3) => (b.min[k] + b.max[k]) / 2, away = (b: THREE.Box3) => Math.abs(mid(b)), most = Math.max(...all.map(away));
  const ends = all.filter((b) => away(b) > 0.5 * most);
  return Math.min(...ends.filter((b) => mid(b) > 0).map((b) => b.min[k])) - Math.max(...ends.filter((b) => mid(b) < 0).map((b) => b.max[k]));
};

describe('a gripper drawn as large as its product', () => {
  for (const { kind } of EFFECTOR_LIST) {
    const p = toolProduct(kind);
    if (!p?.width) continue;
    it(`${p.product} opens as wide as its figures say`, () => {
      expect(made(kind, p.size).grip!.max / p.width![1]).toBeCloseTo(1, 1);
    });
  }

  it('shuts down to the narrowest part listed for it', () => {
    for (const kind of ['carton_clamp', 'soft_gripper'] as const) {
      const p = toolProduct(kind)!;
      expect(Math.abs(made(kind, p.size).grip!.min - p.width![0]), kind).toBeLessThan(0.001);
    }
  });
});

describe('the pads of the carton clamp', () => {
  it('stand as far apart as they are told, square to the part', () => {
    const e = made('carton_clamp', 0.04);
    for (const gap of [e.grip!.min, e.grip!.rest, e.grip!.max]) {
      e.grip!.set(gap);
      expect(between(boxes(e, /^Grip pad$/), 'x')).toBeCloseTo(gap, 4);
    }
  });
});

describe('tools that hold a part by its top', () => {
  it('say where their cups or poles are, with one lot on either side of the middle', () => {
    for (const kind of ['vacuum_pad', 'magnet'] as const) {
      const { cups } = made(kind, 0.04).grip!;
      expect(cups!.length, kind).toBeGreaterThanOrEqual(4);
      for (const k of [0, 1]) expect(cups!.reduce((sum, c) => sum + (c[k] as number), 0), kind).toBeCloseTo(0, 9);
    }
  });

  it('have those at the working end once they are on, and light up', () => {
    for (const kind of ['vacuum_pad', 'magnet'] as const) {
      const e = made(kind, 0.04), at = () => Math.max(...boxes(e, kind === 'magnet' ? /^Pole$/ : /^Bellows cup$/).map((b) => b.max.y));
      e.grip!.set(e.grip!.min);
      expect(at(), kind).toBeCloseTo(e.reach, 3);
      e.grip!.set(e.grip!.max);
      expect(at(), `${kind} off`).toBeGreaterThanOrEqual(e.reach - 0.002);
    }
  });
});
