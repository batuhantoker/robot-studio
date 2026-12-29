import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PANELS, type PanelId } from '@/core/site/car/panels';
import { STEPS, isPanel, upTo } from '@/core/site/car/steps';
import { drawCar, drawPanel } from '@/scene/site/goods/car/draw';
import { Sheets } from '../../../../support/site/sheets';

const IDS = Object.keys(PANELS) as PanelId[];

function count(drawing: THREE.Object3D): { meshes: number; triangles: number; broken: number } {
  let meshes = 0, triangles = 0, broken = 0;
  drawing.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    if (!g) return;
    meshes++;
    triangles += (g.index ?? g.attributes.position).count / 3;
    for (const name of ['position', 'normal']) broken += [...g.attributes[name].array].filter((v) => !Number.isFinite(v)).length;
  });
  return { meshes, triangles, broken };
}
const box = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true);

it('draws every step in at most 40,000 triangles and 4 meshes, and each with more on it than the last', () => {
  let before = 0;
  for (const step of STEPS) {
    const { meshes, triangles, broken } = count(drawCar(upTo(step)));
    expect([step, broken, meshes <= 4, triangles <= 40_000]).toEqual([step, 0, true, true]);
    if (isPanel(step)) expect(triangles).toBeGreaterThan(before);
    before = triangles;
  }
});

it('draws nothing for a car that has not been begun, and the same shape for all that look alike', () => {
  expect(count(drawCar([])).triangles).toBe(0);
  const shapes = (done: readonly string[]) => { const all: THREE.BufferGeometry[] = []; drawCar(done).traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) all.push(g); }); return all; };
  const [one, other] = [shapes(upTo('checked', 'red')), shapes(upTo('checked', 'red').reverse())];
  expect(one.every((g, i) => g === other[i])).toBe(true);
  expect(shapes(upTo('checked', 'white'))[0]).not.toBe(one[0]);
});

it.each(IDS)('draws %s in the box its data gives, and by itself standing on 0', (id) => {
  const { at, size } = PANELS[id], own = box(drawPanel(id)), there = box(drawCar([id]));
  const want = [-size[0] / 2, -size[1] / 2, 0, size[0] / 2, size[1] / 2, size[2]].map((v) => expect.closeTo(v, 2));
  expect([...own.min.toArray(), ...own.max.toArray()]).toEqual(want);
  expect(there.min.toArray()).toEqual(own.min.toArray().map((v, k) => expect.closeTo(v + at[k], 5)));
  expect(count(drawPanel(id, ['primed', 'painted-white', 'glued'])).broken).toBe(0);
});

it('draws the right side as the mirror of the left one', () => {
  const corners = (id: PanelId, side: number) => new Sheets(drawCar([id])).tris.flatMap(({ a, b, c }) => [a, b, c]).map((v) => [v.x, side * v.y, v.z].map((k) => (k + 0).toFixed(4)).join(' ')).sort();
  for (const id of IDS.filter((i) => i.endsWith('-left'))) {
    const left = corners(id, 1), right = corners(id.replace('-left', '-right') as PanelId, -1);
    expect([id, right.length, right.filter((c, i) => c !== left[i])]).toEqual([id, left.length, []]);
  }
});
