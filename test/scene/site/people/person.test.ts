/** Eight people, light enough for thirty of them on a stage, with nothing on them inside out. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LOOKS } from '@/scene/site/people/looks';
import { drawPerson } from '@/scene/site/people/person';
import { release } from '@/scene/site/shapes';
import { Watched } from './watch';

const meshOf = (group: THREE.Group) => group.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;

/** Triangles that look the other way than the skin round them. */
function turned(g: THREE.BufferGeometry): number {
  const at = g.getAttribute('position'), normal = g.getAttribute('normal'), index = g.index!, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), mean = new THREE.Vector3();
  let count = 0;
  for (let t = 0; t < index.count; t += 3) {
    const ids = [0, 1, 2].map((k) => index.getX(t + k));
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(at, ids[k]));
    n.crossVectors(b.sub(a), c.sub(a));
    mean.set(0, 0, 0);
    for (const i of ids) mean.add(a.fromBufferAttribute(normal, i));
    if (n.length() > 2e-7 && n.normalize().dot(mean) < 0) count++;
  }
  return count;
}

it('are women and men from 1.6 to 1.9 m', () => {
  const tall = LOOKS.map((l) => l.body.tall);
  expect(LOOKS.length).toBeGreaterThanOrEqual(8);
  expect([Math.min(...tall) >= 1.6, Math.max(...tall) <= 1.9, new Set(tall).size]).toEqual([true, true, LOOKS.length]);
  expect(new Set(LOOKS.map((l) => l.body.woman)).size).toBe(2);
});

describe.each(LOOKS.map(({ body }, i) => ({ look: i + 1, body })))('person $look', ({ look, body }) => {
  it.each([false, true])('with helmet and vest %s: light, whole and as tall as they are', (on) => {
    const { group } = drawPerson({ look, helmet: on, vest: on }), mesh = meshOf(group), g = mesh.geometry;
    let meshes = 0;
    group.traverse((o) => (meshes += Number((o as THREE.Mesh).isMesh === true)));
    expect([meshes, g.groups.length <= 6, g.index!.count / 3 < 12000, turned(g)]).toEqual([1, true, true, 0]);
    const box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.z).toBeCloseTo(0, 2);
    // Soles, and hair or a helmet on top.
    expect(box.max.z - body.tall).toBeGreaterThan(0.02);
    expect(box.max.z - body.tall).toBeLessThan(0.08);
  });
});

it('are made once for all who look the same, and stay when one of them goes', () => {
  const [a, b, other] = [2, 2, 3].map((look) => drawPerson({ look }).group);
  let gone = 0;
  meshOf(a).geometry.addEventListener('dispose', () => gone++);
  expect([meshOf(a).geometry === meshOf(b).geometry, meshOf(a).geometry === meshOf(other).geometry]).toEqual([true, false]);
  release(a);
  expect(gone).toBe(0);
});

it('stand with their feet on the floor before anything poses them', () => {
  const w = new Watched(6);
  w.drawing.group.updateMatrixWorld(true);
  w.mesh.skeleton.update();
  for (const sole of w.soles) expect(Math.min(...sole.map((i) => w.skin(i).z))).toBeCloseTo(0, 2);
  // Arms down at the sides, not as they are modelled.
  expect(w.joint('left hand').y).toBeLessThan(0.36);
});
