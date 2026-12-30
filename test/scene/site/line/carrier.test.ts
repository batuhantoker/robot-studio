/** What panels hang on: a wheel lies on its two bars, and the jaws that take it go in between them; others stand in two hooks, and no cup is before one of those. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MaterialSet } from '@/cad/materials/library';
import { EFFECTOR_BUILDERS } from '@/cad/registry/effectors';
import { applyTransform, invert } from '@/core/math/linear/transform';
import { type Vec3, add, cross, scale } from '@/core/math/linear/vec';
import { toolProduct } from '@/core/robot/effectors/products';
import { BARS, hooksOf } from '@/core/site/line/hangers/hooks';
import { LOOP, hungAs } from '@/core/site/line/hangers/track';
import { productOf, whatOf } from '@/core/site/products/all';
import { WHEEL } from '@/core/site/products/car/body/surface';
import { elsewhereOf, graspsOf } from '@/core/site/robots/line/fit/grasps';
import { frameOf } from '@/core/site/robots/moves/held';
import { drawCarrier } from '@/scene/site/line/carrier';
import { drawPart } from '@/scene/site/products/draw';
import { CUPS } from '../../../support/site/car/big';
import { Sheets } from '../../../support/site/sheets';

const WHEELS = ['car/wheel-front-left', 'car/wheel-rear-right'];

function cornersOf(root: THREE.Object3D): THREE.Vector3[] {
  const all: THREE.Vector3[] = [], m = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isMesh) return;
    for (let k = 0; k < (mesh.count ?? 1); k++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(k, m);
      else m.identity();
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) all.push(new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m).applyMatrix4(mesh.matrixWorld));
    }
  });
  return all;
}

describe.each(['car', 'cabinet'])('the hangers for a %s', (id) => {
  const product = productOf(id), PARTS = [...new Set(Object.values(product.sets).flatMap(({ parts }) => parts))].filter((part) => product.parts[part].by !== 'bolts');

  it.each(PARTS)('have the %s by its lower edge, and leave room for all cups', (part) => {
    const what = whatOf(product, part), { at: hangs, out } = hungAs(what), frame = frameOf(hangs), carrier = new Sheets(drawCarrier(what)), sheet = new Sheets(drawPart(what)), own = invert(frame);
    for (const { y, low } of hooksOf(what)) {
      // The rubber on a hook touches it from below, and the lip is before it.
      const near = Array.from({ length: 80 }, (_, i) => sheet.from(applyTransform(own, [out - i * 0.01, y, low]), 0.1));
      expect(Math.min(...near), `hook at ${y.toFixed(2)}`).toBeLessThan(0.02);
      expect(carrier.from([out / 2, y, low - 0.01], 0.1)).toBeLessThan(0.012);
    }
    for (const { p, n, side, deep } of [...graspsOf(CUPS, what), ...elsewhereOf(CUPS, what)]) CUPS.cups!.forEach(([x, z, r], i) => {
      for (const a of Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4)) for (const off of [0, 0.02, 0.05]) {
        const at = add(add(p, add(scale(side, x + r * Math.cos(a)), scale(cross(n, side), z + r * Math.sin(a)))), scale(n, off - deep[i]));
        expect(carrier.from(applyTransform(frame, at), 0.02), `cup ${i}`).toBeGreaterThan(0.006);
      }
    });
  });
});

describe('the hanger for a wheel', () => {
  const [bars, tool] = [new Map<string, THREE.Vector3[]>(), { corners: [] as THREE.Vector3[], reach: 0, grip: null as never }];
  beforeAll(() => {
    for (const what of WHEELS) bars.set(what, cornersOf(drawCarrier(what)));
    const rig = EFFECTOR_BUILDERS.wheel_gripper({ mats: new MaterialSet(), flange: new THREE.Vector3(), tip: new THREE.Vector3(), approach: new THREE.Vector3(0, 1, 0), size: toolProduct('wheel_gripper')!.size, payload: 0 });
    rig.grip!.set(rig.grip!.max);
    Object.assign(tool, { corners: cornersOf(rig.group), reach: rig.reach, grip: rig.grip });
  });

  it('has two bars that touch the tread from below, and nothing where the wheel is', () => {
    for (const what of WHEELS) {
      const mesh = drawCarrier(what), ray = new THREE.Raycaster(), from = (x: number, degrees: number) => {
        const a = (degrees * Math.PI) / 180;
        ray.set(new THREE.Vector3(x, 0, LOOP.hold), new THREE.Vector3(0, Math.sin(a), -Math.cos(a)));
        return ray.intersectObject(mesh)[0]?.distance ?? Infinity;
      };
      mesh.updateMatrixWorld(true);
      for (const x of [-0.06, 0, 0.06]) {
        const all = Array.from({ length: 360 }, (_, a) => ({ a: a - 180, far: from(x, a - 180) })), touched = all.filter(({ far }) => far < WHEEL.r + 1e-3).map(({ a }) => a);
        expect(Math.min(...all.map(({ far }) => far))).toBeGreaterThan(WHEEL.r - 1e-3);
        expect(touched.map(Math.sign)).toEqual(expect.arrayContaining([-1, 1]));
        for (const a of touched) expect(Math.abs(a)).toBeCloseTo((Math.asin(BARS) * 180) / Math.PI, -1);
      }
    }
  });

  it('leaves room for every jaw, whichever way the wheel is taken', () => {
    for (const what of WHEELS) {
      const { at, out } = hungAs(what), frame = frameOf(at), ways = graspsOf(tool.grip, what), rings = bars.get(what)!.filter(({ x }) => x > out - 0.1 && x < out + 0.05);
      expect(ways.length).toBe(2);
      for (const { p, n, side } of ways) {
        const [down, along] = [n.map((v) => -v), side].map((v) => new THREE.Vector3(...(v as Vec3))), across = new THREE.Vector3().crossVectors(along, down), m = new THREE.Matrix4().makeBasis(along, down, across);
        m.setPosition(new THREE.Vector3(...p).addScaledVector(down, -tool.reach));
        const near = tool.corners.map((c) => new THREE.Vector3(...applyTransform(frame, c.clone().applyMatrix4(m).toArray()))).filter(({ x }) => x < out + 0.05);
        expect(near.length).toBeGreaterThan(100);
        expect(near.reduce((least, c) => rings.reduce((far, r) => Math.min(far, Math.hypot(c.y - r.y, c.z - r.z)), least), Infinity)).toBeGreaterThan(0.01);
      }
    }
  });
});
