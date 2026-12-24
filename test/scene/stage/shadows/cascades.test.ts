/** Shadow maps for a hall: each shows all that is seen of its slice, sharply near the camera, on a grid that stays where it is. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Cascades, SLICES, type Slice, axesTo, sightOf } from '@/scene/stage/shadows/cascades';

const TEXELS = 2048, LIGHT = new THREE.Vector3(-0.14, -1.13, 1.6), AXES = axesTo(LIGHT);
const HALL = new THREE.Box3(new THREE.Vector3(-30, -15, 0), new THREE.Vector3(30, 15, 4));

function camera(eye: number[], target: number[], near = 0.3): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(32, 1.6, near, 1000);
  c.up.set(0, 0, 1);
  c.position.fromArray(eye);
  c.lookAt(...(target as [number, number, number]));
  c.updateMatrixWorld();
  return c;
}
const fit = (c: THREE.PerspectiveCamera, cascades = new Cascades()) => cascades.fit(sightOf(c, new THREE.Matrix4()), AXES, HALL, c.near, TEXELS);

/** Spots all over the hall that the camera sees, with how deep in the view they are. */
function seen(c: THREE.PerspectiveCamera): { p: THREE.Vector3; depth: number }[] {
  const all: { p: THREE.Vector3; depth: number }[] = [];
  for (let x = -30; x <= 30; x += 0.75) for (let y = -15; y <= 15; y += 0.75) for (const z of [0, 1.5, 4]) {
    const p = new THREE.Vector3(x, y, z), q = p.clone().project(c), depth = -p.clone().applyMatrix4(c.matrixWorldInverse).z;
    if (depth > c.near && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) all.push({ p, depth });
  }
  return all;
}
const VIEWS = {
  'at a gripper': camera([0.8, -0.9, 1.2], [0, 0.4, 0.8], 0.1),
  'at eye height': camera([-28, -12, 1.7], [10, 4, 1]),
  'over a line': camera([9, -11, 8], [0, 1, 0.5]),
  'over all of it': camera([40, -46, 34], [0, 0, 0], 20),
};

describe.each(Object.entries(VIEWS))('%s', (_, c) => {
  const slices = fit(c), spots = seen(c), inIt = ({ begin, end }: Slice) => spots.filter(({ depth }) => depth >= begin && depth < end);

  it('all that is seen is in the map of its slice, and all that shades it is drawn there', () => {
    expect(spots.length).toBeGreaterThan(5);
    expect(slices.reduce((n, s) => n + inIt(s).length, 0)).toBeGreaterThanOrEqual(spots.length);
    for (const s of slices) for (const { p } of inIt(s)) {
      const off = Math.max(Math.abs(p.dot(AXES[0]) - s.x), Math.abs(p.dot(AXES[1]) - s.y));
      expect(off).toBeLessThan((TEXELS / 2 - 3) * s.texel);
      for (const up of [0, 2, 6]) expect(Math.min(...s.sides.map((side) => side.distanceToPoint(p.clone().addScaledVector(AXES[2], up))))).toBeGreaterThan(0);
    }
  });

  it('the slices follow one another, each giving way to the next', () => {
    expect(slices[0].begin).toBe(0);
    slices.slice(1).forEach((s, i) => expect([s.begin, slices[i].fade < slices[i].end, s.texel >= slices[i].texel]).toEqual([slices[i].fade, true, true]));
  });
});

it('is finer near the camera, and one map does for a view from high above', () => {
  const [near, , far] = fit(VIEWS['at eye height']);
  expect(near.texel).toBeLessThan(0.006);
  expect(far.texel).toBeGreaterThan(3 * near.texel);
  expect(fit(camera([0, 0, 180], [0, 0.001, 0], 120))).toHaveLength(1);
  expect(fit(VIEWS['at eye height'])).toHaveLength(SLICES);
  expect(fit(camera([0, -40, 2], [0, -80, 2]))).toEqual([]);
});

it('keeps its grid and its widths while the view moves a little to and fro', () => {
  const cascades = new Cascades(), texels: string[] = [];
  for (let i = 0; i < 200; i++) {
    const a = 0.02 * Math.sin(i / 7), slices = fit(camera([9 + a, -11, 8 + a], [2 * a, 1, 0.5]), cascades);
    for (const { x, y, texel } of slices) for (const v of [x, y]) expect(Math.abs(v / texel - Math.round(v / texel))).toBeLessThan(1e-6);
    texels.push(slices.map((s) => s.texel).join());
  }
  expect(texels.filter((t, i) => i && t !== texels[i - 1]).length).toBeLessThanOrEqual(1);
});

it('lies along the stage, so that edges along x have no steps', () => {
  expect(new THREE.Vector3(1, 0, 0).dot(AXES[1])).toBeCloseTo(0, 12);
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) expect(AXES[a].dot(AXES[b])).toBeCloseTo(0, 12);
  expect(new THREE.Vector3().crossVectors(AXES[0], AXES[1]).dot(AXES[2])).toBeCloseTo(1, 12);
});
