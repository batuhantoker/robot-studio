/** The camera over a built stage: where its views are, and the way back from each. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { corners } from '@/scene/viewport/site/look';
import { LINE, siteCamera } from './fake-site';

type Fake = ReturnType<typeof siteCamera>;
/** Where the camera is and what it looks at. */
const at = ({ camera, controls }: Fake) => [camera.position, controls.target].flatMap((p) => p.toArray());
const near = (a: number[], b: number[], digits = 6) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], digits));
/** How far the points reach towards the edges of the picture, 1 being the edge. */
const reach = ({ camera }: Fake, points: THREE.Vector3[]) => Math.max(...points.map((p) => p.clone().project(camera)).flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));

function open(options?: Parameters<typeof siteCamera>[0]): Fake {
  const s = siteCamera(options);
  s.enter();
  s.frames();
  return s;
}

describe('entering and leaving', () => {
  it('shows all of the place, and puts the camera back to where it was', () => {
    const s = siteCamera(), before = at(s);
    s.enter();
    expect([s.view.working, s.view.above]).toEqual([true, false]);
    s.frames();
    expect(reach(s, s.site.boxes.flatMap(corners))).toBeLessThan(0.9);
    expect(reach(s, s.site.boxes.flatMap(corners))).toBeGreaterThan(0.8);
    s.now.working = false;
    s.frames();
    expect(s.view.working).toBe(false);
    near(at(s), before);
  });

  it('comes back to the stage as it was left, from above too', () => {
    const s = open();
    s.view.close(s.site.boxes[1]);
    s.view.lookDown();
    s.frames();
    const left = at(s);
    s.now.working = false;
    s.frames();
    expect(s.view.above).toBe(false);
    s.now.working = true;
    s.enter();
    s.frames();
    expect(s.view.above).toBe(true);
    near(at(s), left);
  });

  it('gives back the controls and the planes the moment something else is shown', () => {
    const s = open(), { controls, camera } = s;
    expect([controls.enablePan, controls.enableZoom]).toEqual([false, false]);
    s.now.shown = s.now.working = false;
    s.view.step(0);
    expect([controls.enablePan, controls.enableZoom, controls.enableRotate, controls.maxPolarAngle]).toEqual([true, true, true, Math.PI]);
    const far = camera.position.distanceTo(controls.target);
    near([camera.near, camera.far], [far / 200, far * 20]);
  });
});

describe('straight down', () => {
  it('lays the long side of the place along the picture, and turns back to where the camera was', () => {
    for (const [solids, up] of [[LINE, [0, 1]], [LINE.map(({ at: a, ...box }) => ({ ...box, at: { ...a, x: -a.y, y: a.x, yaw: a.yaw + Math.PI / 2 } })), [1, 0]]] as const) {
      const s = open({ solids: [...solids] }), before = at(s), heard: boolean[] = [];
      s.view.onAbove((on) => heard.push(on));
      s.view.lookDown();
      s.frames();
      const back = new THREE.Vector3().setFromMatrixColumn(s.camera.matrixWorld, 2), top = new THREE.Vector3().setFromMatrixColumn(s.camera.matrixWorld, 1);
      expect(back.z).toBeCloseTo(1, 6);
      near([top.x, top.y], [...up], 4);
      expect(s.controls.enableRotate).toBe(false);
      expect(reach(s, s.site.boxes.flatMap(corners))).toBeLessThan(0.95);
      s.view.lookDown();
      s.frames();
      near(at(s), before, 5);
      expect(heard).toEqual([true, false]);
    }
  });
});

describe('one thing brought close', () => {
  it('fills the picture with room round it, and goes back the second time', () => {
    const s = open(), before = at(s), [, bench, other] = s.site.boxes;
    s.view.close(bench);
    s.frames();
    expect(reach(s, corners(bench))).toBeGreaterThan(0.4);
    expect(reach(s, corners(bench))).toBeLessThan(0.7);
    s.view.close(other);
    s.frames();
    s.view.close(other);
    s.frames();
    near(at(s), before);
  });

  it('is only glided to when it is out of view', () => {
    const s = open(), [, bench, other] = s.site.boxes;
    s.view.close(bench);
    s.frames();
    const before = at(s);
    s.view.show(bench);
    s.frames();
    near(at(s), before);
    s.view.show(other);
    s.frames();
    expect(reach(s, corners(other))).toBeLessThan(1);
  });
});

it('shows some of the place from the side that is asked for, or else from where it is', () => {
  const s = open(), work = s.site.boxes[1], side = () => { const { position: p } = s.camera, { target: t } = s.controls; return [Math.atan2(p.y - t.y, p.x - t.x), Math.asin((p.z - t.z) / p.distanceTo(t))]; }, was = side();
  s.view.all(work);
  s.frames();
  near(side(), was, 5);
  s.view.all(work, { turn: 2, lift: 0.5 });
  s.frames();
  near(side(), [2, 0.5], 5);
  expect(reach(s, corners(work))).toBeLessThan(0.65);
  s.view.all(work, { turn: 2, lift: 0.5, room: 1 });
  s.frames();
  near(side(), [2, 0.5], 5);
  expect(reach(s, corners(work))).toBeCloseTo(0.88);
  s.view.all(undefined, { turn: 1, lift: 0.7 });
  s.frames();
  near(side(), [1, 0.7], 5);
  expect(reach(s, s.site.boxes.flatMap(corners))).toBeGreaterThan(0.8);
});

describe('the middle of the view', () => {
  it('is on the floor, and turned so that things run to the right of the picture', () => {
    const s = open(), { x, y, yaw } = s.view.middle(), right = new THREE.Vector3().setFromMatrixColumn(s.camera.matrixWorld, 0);
    const p = new THREE.Vector3(x, y, 0).project(s.camera);
    near([p.x, p.y], [0, 0], 5);
    expect(right.dot(new THREE.Vector3(Math.cos(yaw), Math.sin(yaw), 0))).toBeGreaterThan(Math.SQRT1_2 - 1e-6);
    expect(Math.abs(yaw / (Math.PI / 2) - Math.round(yaw / (Math.PI / 2)))).toBeLessThan(1e-9);
  });

  it('goes where it is shifted, in metres on the floor, no further than the place reaches', () => {
    const s = open(), from = s.view.middle(), right = new THREE.Vector3().setFromMatrixColumn(s.camera.matrixWorld, 0);
    s.view.shift(1.5, 0);
    const to = s.view.middle();
    near([to.x - from.x, to.y - from.y], [1.5 * right.x, 1.5 * right.y], 4);
    s.view.shift(500, 0);
    expect(s.controls.target.x).toBeLessThan(s.site.bounds.max.x + 5);
  });
});
