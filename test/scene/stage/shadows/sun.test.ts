/** The key light of a built stage, as the renderer asks for it: a part of one map for every slice. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { SLICES } from '@/scene/stage/shadows/cascades';
import { Sun } from '@/scene/stage/shadows/sun';

/** A sun over a hall that has been moved and turned, seen from eye height in it. */
function shone(eye = [-28, -12, 1.7], target = [10, 4, 1]) {
  const sun = new Sun(), stage = new THREE.Group(), camera = new THREE.PerspectiveCamera(32, 1.6, 0.3, 1000);
  stage.position.set(3, -2, 0.4);
  stage.rotation.z = 0.7;
  stage.add(sun, camera);
  sun.position.set(-0.14, -1.13, 1.6);
  camera.up.set(0, 0, 1);
  camera.position.fromArray(eye);
  stage.updateMatrixWorld(true);
  camera.lookAt(stage.localToWorld(new THREE.Vector3().fromArray(target)));
  stage.updateMatrixWorld(true);
  sun.shadow.stage = stage;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.box.set(new THREE.Vector3(-30, -15, -0.05), new THREE.Vector3(30, 15, 4));
  sun.shadow.updateMatrices(sun, camera);
  return { sun, stage, camera };
}

it('changes the part of three it needs to, which a new version of three may have moved', () => {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  expect(chunk).toContain(`#define SUN_LIGHT_CASCADES ${SLICES}`);
  expect(chunk).toContain('inOwnMap( sunShadowMatrix[ cascadeOffset + i ]');
  expect(chunk).not.toContain('sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition');
});

it('finds what is seen in its slice of the map, with room for what is above it', () => {
  const { sun: { shadow }, stage, camera } = shone();
  let found = 0;
  for (let x = -29; x <= 29; x += 2) for (let y = -14; y <= 14; y += 2) for (const z of [0, 3.9]) {
    const p = stage.localToWorld(new THREE.Vector3(x, y, z)), q = p.clone().project(camera), depth = -p.clone().applyMatrix4(camera.matrixWorldInverse).z;
    if (depth < camera.near || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue;
    const i = shadow._cascadeData.findIndex(({ x: begin, y: end }) => depth >= begin && depth < end), at = p.applyMatrix4(shadow.getMatrix(i));
    expect(i).toBeGreaterThanOrEqual(0);
    expect([at.x * SLICES > i, at.x * SLICES < i + 1, at.y > 0, at.y < 1, at.z > 0, at.z < 1]).toEqual(Array(6).fill(true));
    found++;
  }
  expect(found).toBeGreaterThan(50);
});

it('draws nothing into a map that no slice needs', () => {
  const { sun: { shadow } } = shone([0, 0, 180], [0, 0.001, 0]), ball = new THREE.Sphere(new THREE.Vector3(), 500);
  expect(Array.from({ length: SLICES }, (_, i) => shadow.getFrustum(i).intersectsSphere(ball))).toEqual([true, false, false]);
});
