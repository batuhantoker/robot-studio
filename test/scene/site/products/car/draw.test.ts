import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CAR } from '@/core/site/products/car/car';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';
import { STEPS } from '@/core/site/products/car/steps';
import { COLOURS } from '@/core/site/products/colours';
import { upTo } from '@/core/site/products/steps';
import { drawPart, drawWhole } from '@/scene/site/products/draw';
import { Sheets } from '../../../../support/site/sheets';

const IDS = Object.keys(PANELS) as PanelId[], drawCar = (done: readonly string[]) => drawWhole(CAR, done), drawPanel = (id: PanelId, done?: readonly string[]) => drawPart(`car/${id}`, done);

function shapes(drawing: THREE.Object3D): THREE.BufferGeometry[] {
  const all: THREE.BufferGeometry[] = [];
  drawing.traverse((o) => {
    if (o instanceof THREE.Mesh) all.push(o.geometry);
  });
  return all;
}
function count(drawing: THREE.Object3D): { meshes: number; triangles: number; broken: number } {
  const all = shapes(drawing), at = new THREE.Vector3();
  return {
    meshes: all.length,
    triangles: all.reduce((n, g) => n + (g.index ?? g.attributes.position).count / 3, 0),
    // Without a place, or without a direction, which comes out black.
    broken: all.flatMap(({ attributes: { position, normal } }) => Array.from({ length: position.count }, (_, i) => at.fromBufferAttribute(position, i).length() < 9 && at.fromBufferAttribute(normal, i).length() > 0.9)).filter((good) => !good).length,
  };
}
const box = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true);

it('draws every step in at most 40,000 triangles and 4 meshes, and each with more on it than the last', () => {
  let before = 0;
  for (const step of STEPS) {
    const { meshes, triangles, broken } = count(drawCar(upTo(CAR, step)));
    expect([step, broken, meshes <= 4, triangles <= 40_000]).toEqual([step, 0, true, true]);
    if (step in PANELS) expect(triangles).toBeGreaterThan(before);
    before = triangles;
  }
});

it('draws nothing for a car that has not been begun, and the same shape for all that look alike', () => {
  expect(count(drawCar([])).triangles).toBe(0);
  const [one, other] = [shapes(drawCar(upTo(CAR, 'checked', 'red'))), shapes(drawCar(upTo(CAR, 'checked', 'red').reverse()))];
  expect(one.every((g, i) => g === other[i])).toBe(true);
  expect(shapes(drawCar(upTo(CAR, 'checked', 'white')))[0]).not.toBe(one[0]);
});

it('gives every sheet the paint of the moment, whatever it was in when it was first drawn', () => {
  const brightest = (id: PanelId, done: string[]) => {
    const { color } = shapes(drawPanel(id, done))[0].attributes, all = Array.from({ length: color.count }, (_, i) => new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, i));
    return all.reduce((a, b) => (b.r + b.g + b.b > a.r + a.g + a.b ? b : a)).toArray();
  };
  for (const id of ['side-right', 'bonnet', 'door-rear-left'] as const) for (const [name, { hex }] of Object.entries(COLOURS)) {
    expect([id, name, ...brightest(id, ['primed', `painted-${name}`])]).toEqual([id, name, ...new THREE.Color(hex).toArray().map((v) => expect.closeTo(v, 3))]);
  }
});

it.each(IDS)('draws %s in the box its data gives, and by itself standing on 0', (id) => {
  const { at, size } = PANELS[id], own = box(drawPanel(id)), there = box(drawCar([id]));
  const want = [-size[0] / 2, -size[1] / 2, 0, size[0] / 2, size[1] / 2, size[2]].map((v) => expect.closeTo(v, 2));
  expect([...own.min.toArray(), ...own.max.toArray()]).toEqual(want);
  expect(there.min.toArray()).toEqual(own.min.toArray().map((v, k) => expect.closeTo(v + at[k], 5)));
  expect(count(drawPanel(id, ['primed', 'painted-white', 'glued'])).broken).toBe(0);
});

it('lets no strip finer than 4 mm darken across, which from afar would leave white dots', () => {
  for (const { index, attributes: { position, color } } of shapes(drawCar(upTo(CAR, 'checked')))) {
    if (!index || !color) continue;
    const corner = (from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(from, index.getX(i));
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => corner(position, i + k)), wide = (2 * new THREE.Triangle(a, b, c).getArea()) / Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      if (wide > 0.004) continue;
      const light = [0, 1, 2].map((k) => corner(color, i + k).length());
      expect(Math.max(...light) / Math.min(...light), a.toArray().map((v) => v.toFixed(3)).join(' ')).toBeLessThan(1.3);
    }
  }
});

it('draws the right side as the mirror of the left one', () => {
  const corners = (id: PanelId, side: number) => new Sheets(drawCar([id])).tris.flatMap(({ a, b, c }) => [a, b, c]).map((v) => [v.x, side * v.y, v.z].map((k) => (k + 0).toFixed(4)).join(' ')).sort();
  for (const id of IDS.filter((i) => i.endsWith('-left'))) {
    const left = corners(id, 1), right = corners(id.replace('-left', '-right') as PanelId, -1);
    expect([id, right.length, right.filter((c, i) => c !== left[i])]).toEqual([id, left.length, []]);
  }
});
