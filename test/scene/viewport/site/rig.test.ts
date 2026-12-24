/** What the camera of a built stage may do: never under the floor, never far from the place, and planes that cut nothing off. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { LENS, eyeOf } from '@/scene/viewport/site/look';
import { Rig } from '@/scene/viewport/site/rig';
import { siteCamera } from './fake-site';

function rig() {
  const { stage, site, camera, controls } = siteCamera();
  // As it is when the robot in control has been driven away.
  site.group.position.set(4, -3, 0.2);
  site.group.rotation.z = 2;
  site.group.updateMatrixWorld(true);
  const r = new Rig(stage, site, () => []);
  return { r, camera, controls, site, eye: () => site.group.worldToLocal(camera.position.clone()) };
}
const LOOK = { target: new THREE.Vector3(2, 1, 0.8), turn: -0.8, lift: 0.5, size: 2, lens: LENS };

it('puts the camera where it is told, in the frame of a stage that has moved', () => {
  const { r, eye } = rig();
  r.put(LOOK);
  expect(eye().distanceTo(eyeOf(LOOK))).toBeLessThan(1e-9);
  const { target, turn, lift, size } = r.look();
  expect([...target.toArray(), turn, lift, size]).toEqual([2, 1, 0.8, -0.8, 0.5, 2].map((v) => expect.closeTo(v, 9)));
});

it('keeps it over the floor, near the place, and no further off than shows all of it', () => {
  const { r, eye, site } = rig();
  for (const lift of [-1.2, -0.3, 0]) for (const z of [-2, 0, 3]) {
    r.put({ ...LOOK, target: new THREE.Vector3(200, -300, z), lift, size: 500 });
    const { target, size } = r.look();
    expect(eye().z).toBeGreaterThan(0.099);
    expect(site.bounds.distanceToPoint(target.setZ(0.5))).toBeLessThan(6);
    expect(size).toBeLessThan(30);
  }
  r.down = 0;
  r.put(LOOK);
  expect([eye().z, r.look().lift, r.look().size]).toEqual([180.8, Math.PI / 2, 2].map((v) => expect.closeTo(v, 3)));
});

it('cuts nothing off near the camera or far away', () => {
  const { r, camera, site } = rig(), ray = new THREE.Raycaster(), corner = new THREE.Vector3();
  for (let i = 0; i < 40; i++) {
    r.put({ ...LOOK, target: new THREE.Vector3(-9 + i * 0.45, 1.2, 0.5), turn: i, lift: 0.05 + (i % 7) * 0.2, size: 0.1 * 1.17 ** i });
    r.planes();
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const [hit] = ray.intersectObject(site.group, true);
      // Inside a thing there is nothing to keep.
      if (hit && hit.face!.normal.clone().transformDirection(hit.object.matrixWorld).dot(ray.ray.direction) < 0) expect(camera.near).toBeLessThan(hit.distance);
    }
    for (const p of [site.bounds.min, site.bounds.max]) expect(site.group.localToWorld(corner.copy(p)).distanceTo(camera.position)).toBeLessThan(camera.far);
    expect(camera.near).toBeGreaterThanOrEqual(0.01);
  }
});
