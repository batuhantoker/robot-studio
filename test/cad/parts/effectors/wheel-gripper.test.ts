/** The wheel gripper is built for the wheels of one car: its jaws go round their tires, into the wheel arch with them, and its sockets onto their nuts. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { partOf } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import { EFFECTOR_BUILDERS } from '@/cad/registry/effectors';
import { toolProduct } from '@/core/robot/effectors/products';
import { WHEEL } from '@/core/site/products/car/body/surface';

const { size } = toolProduct('wheel_gripper')!, tool = EFFECTOR_BUILDERS.wheel_gripper({ mats: new MaterialSet(), flange: new THREE.Vector3(), tip: new THREE.Vector3(), approach: new THREE.Vector3(0, 1, 0), size, payload: 0 });
const grip = tool.grip!, face = tool.reach - grip.deep!;
/** The tread begins so far behind the outer face of the wheel, after the round shoulder of its tire. */
const TREAD = face + 0.032;

/** Every corner of the parts called that, with the approach along +y, `gap` open. */
function corners(label: RegExp, gap: number): THREE.Vector3[] {
  const all: THREE.Vector3[] = [], m = new THREE.Matrix4();
  grip.set(gap);
  tool.group.updateMatrixWorld(true);
  tool.group.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isMesh || !label.test(partOf(o)?.label ?? '')) return;
    const { position } = mesh.geometry.attributes;
    for (let k = 0; k < (mesh.count ?? 1); k++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(k, m);
      else m.identity();
      for (let i = 0; i < position.count; i++) all.push(new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(m).applyMatrix4(mesh.matrixWorld));
    }
  });
  return all;
}

const around = ({ x, z }: THREE.Vector3) => Math.hypot(x, z), turn = ({ x, z }: THREE.Vector3) => Math.atan2(-z, x);

describe('the wheel gripper', () => {
  it('has its pads on the tread when it is shut, and as far off all round when it is open', () => {
    for (const gap of [grip.min, grip.max]) {
      const pads = corners(/^Jaw pad$/, gap);
      for (const k of [0, 1, 2]) {
        const near = pads.filter((p) => Math.cos(turn(p) - (k * 2 * Math.PI) / 3) > 0.9 && p.y > TREAD), least = Math.min(...near.map(around));
        expect(near.length, `jaw ${k}`).toBeGreaterThan(0);
        expect(least - gap / 2, `jaw ${k} at ${gap}`).toBeGreaterThanOrEqual(-1e-6);
        expect(least - gap / 2, `jaw ${k} at ${gap}`).toBeLessThan(0.002);
      }
    }
    expect(grip.min).toBeCloseTo(2 * WHEEL.r, 6);
  });

  it('goes into the wheel arch with its jaws open, and keeps the rest of it off the fender', () => {
    // The fender stands out so far over the wheel.
    const inside = corners(/./, grip.max).filter((p) => p.y > face - 0.03);
    expect(inside.length).toBeGreaterThan(0);
    for (const p of inside) expect(around(p)).toBeLessThan(WHEEL.arch - 0.003);
  });

  it('has a socket on each of the five nuts, the first in line with a jaw', () => {
    const sockets = corners(/^Socket$/, grip.min), at = Array.from({ length: 5 }, (_, k) => new THREE.Vector3(WHEEL.nuts * Math.cos((k * 2 * Math.PI) / 5), 0, -WHEEL.nuts * Math.sin((k * 2 * Math.PI) / 5)));
    for (const [k, nut] of at.entries()) {
      const own = sockets.filter((p) => Math.hypot(p.x - nut.x, p.z - nut.z) < 0.02), box = new THREE.Box3().setFromPoints(own);
      expect(box.getCenter(new THREE.Vector3()).setY(0).distanceTo(nut), `socket ${k}`).toBeLessThan(1e-3);
      // They are 26 mm below the wheel's outer face.
      expect(box.max.y - face, `socket ${k}`).toBeGreaterThan(0.026);
    }
  });
});
