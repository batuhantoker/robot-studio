/** What a running tool leaves behind on its way over a surface. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Trace } from '@/scene/task/trace';

const UP = new THREE.Vector3(0, 0, 1);
const at = (x: number, y = 0) => new THREE.Vector3(x, y, 0);
const place = (t: Trace, i: number) => {
  const m = new THREE.Matrix4();
  t.mesh.getMatrixAt(i, m);
  return m;
};
const where = (t: Trace, i: number) => new THREE.Vector3().setFromMatrixPosition(place(t, i));

describe('a bead of glue', () => {
  it('is laid link by link along the way, and none while the nozzle stands still', () => {
    const t = new Trace({ look: 'glue', wide: 0.01, within: 0.02 });
    for (let i = 0; i < 5; i++) t.lay(at(0), UP);
    expect(t.links).toBe(1);
    t.lay(at(0.07), UP);
    // One at the start, then one to every 1.4 radii.
    expect(t.links).toBe(1 + Math.floor(0.07 / 0.007));
    expect(where(t, 5).x).toBeCloseTo(0.0315, 6);
  });

  it('lies on the surface whichever way that faces', () => {
    const t = new Trace({ look: 'glue', wide: 0.01, within: 0.02 }), wall = new THREE.Vector3(0, -1, 0);
    t.lay(at(0), wall);
    t.lay(at(0.03), wall);
    const [x, y, z] = [0, 1, 2].map((k) => new THREE.Vector3().setFromMatrixColumn(place(t, 2), k).normalize());
    expect(z.dot(wall)).toBeCloseTo(1, 6);
    expect(y.x).toBeCloseTo(1, 6);
    expect(x.dot(y)).toBeCloseTo(0, 6);
  });

  it('starts anew once the nozzle has been lifted', () => {
    const t = new Trace({ look: 'glue', wide: 0.01, within: 0.02 });
    t.lay(at(0), UP);
    t.lift();
    t.lay(at(0.5), UP);
    expect(t.links).toBe(2);
    expect(where(t, 1).x).toBeCloseTo(0.5, 9);
  });

  it('is nothing to click on', () => {
    const t = new Trace({ look: 'glue', wide: 0.01, within: 0.02 });
    t.lay(at(0), UP);
    expect(new THREE.Raycaster(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)).intersectObject(t.mesh)).toEqual([]);
  });
});

describe('a weld', () => {
  it('glows where it is new and has cooled to steel after a while', () => {
    const t = new Trace({ look: 'weld', wide: 0.006, within: 0.02 }), c = new THREE.Color();
    const colour = () => (t.mesh.getColorAt(0, c), c.clone());
    t.lay(at(0), UP);
    t.update(0.01);
    const hot = colour();
    expect(hot.r).toBeGreaterThan(1);
    expect(hot.r).toBeGreaterThan(3 * hot.b);
    for (let i = 0; i < 40; i++) t.update(0.1);
    const cold = colour();
    expect(Math.max(cold.r, cold.g, cold.b) - Math.min(cold.r, cold.g, cold.b)).toBeLessThan(0.15);
    expect(cold.r).toBeLessThan(1);
  });
});

describe('screws and paint', () => {
  it('leaves one head to every screw, however far the tool goes on', () => {
    const t = new Trace({ look: 'screw', wide: 0.01, within: 0.02 });
    t.lay(at(0), UP);
    t.lay(at(0.4), UP);
    expect(t.links).toBe(1);
  });

  it('is as wide as the spray where it lands', () => {
    const t = new Trace({ look: 'paint', wide: 0.02, within: 0.4 });
    t.lay(at(0), UP, 3);
    expect(new THREE.Vector3().setFromMatrixScale(place(t, 0)).x).toBeCloseTo(0.03, 6);
  });
});

it('lets the oldest go when there are more than it can draw', () => {
  const t = new Trace({ look: 'glue', wide: 0.002, within: 0.02 });
  t.lay(at(0), UP);
  t.lay(at(0.0014 * 4100), UP);
  expect(t.links).toBeGreaterThan(4000);
  expect(t.mesh.count).toBe(4000);
  expect(where(t, 0).x).toBeGreaterThan(5);
});
