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

it('has its cups alike on both sides of its middle, so that it holds as well when turned by half', () => {
  const all = EFFECTOR_LIST.flatMap(({ kind }) => { const cups = made(kind, toolProduct(kind)?.size ?? 0.1).grip?.cups; return cups ? [{ kind, cups }] : []; });
  expect(all.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['suction', 'vacuum_pad', 'panel_gripper', 'magnet']));
  for (const { kind, cups } of all) for (const [x, z, r] of cups) expect(cups.some(([a, b, c]) => Math.hypot(a + x, b + z, c - r) < 1e-9), kind).toBe(true);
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

/** Tools that hold a part by its top, and what of them touches it. */
const TOPS = { vacuum_pad: /^Bellows cup$/, panel_gripper: /^Suction cup$/, magnet: /^Pole$/ } as const, tops = Object.keys(TOPS) as (keyof typeof TOPS)[];

describe('tools that hold a part by its top', () => {
  it('say where their cups or poles are, with one lot on either side of the middle', () => {
    for (const kind of tops) {
      const { cups } = made(kind, 0.04).grip!;
      expect(cups!.length, kind).toBeGreaterThanOrEqual(4);
      for (const k of [0, 1]) expect(cups!.reduce((sum, c) => sum + (c[k] as number), 0), kind).toBeCloseTo(0, 9);
    }
  });

  it('have those at the working end once they are on, and light up', () => {
    for (const kind of tops) {
      const e = made(kind, 0.04), at = () => Math.max(...boxes(e, TOPS[kind]).map((b) => b.max.y));
      e.grip!.set(e.grip!.min);
      expect(at(), kind).toBeCloseTo(e.reach, 3);
      e.grip!.set(e.grip!.max);
      expect(at(), `${kind} off`).toBeGreaterThanOrEqual(e.reach - 0.002);
    }
  });
});

describe('the panel gripper', () => {
  const e = made('panel_gripper', 0.12), { cups, min, max } = e.grip!;
  /** Where the lip of each cup is along the approach, in the order of `cups`. */
  const lips = () => { const all = boxes(e, /^Suction cup$/); return cups!.map(([x, z]) => all.find((b) => Math.hypot((b.min.x + b.max.x) / 2 - x, (b.min.z + b.max.z) / 2 - z) < 1e-6)!.max.y - e.reach); };

  it('has cups that follow the curve of a panel, pushed in or out as far as their springs go', () => {
    const deep = [0.008, 0, 0.01, -0.01, 0.3, -0.3];
    e.grip!.follows!(deep);
    for (const gap of [min, max]) {
      e.grip!.set(gap);
      const [a, b, c, d, far, near] = lips();
      [a, b, c, d].forEach((v, i) => expect(v).toBeCloseTo(deep[i], 6));
      expect(far).toBeCloseTo(0.012, 6);
      expect(far - near).toBeCloseTo(e.grip!.gives!, 6);
    }
  });

  it('has them all level without a panel, and on a flat one', () => {
    e.grip!.follows!();
    e.grip!.set(max);
    for (const v of lips()) expect(v).toBeCloseTo(0.012, 6);
    e.grip!.set(min);
    for (const v of lips()) expect(v).toBeCloseTo(0, 6);
  });
});
