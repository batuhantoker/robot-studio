/** A viewport on a stage without WebGL, two robots to stand on it, and where they are drawn. */
import * as THREE from 'three';
import { expect, vi } from 'vitest';
import { stageBase } from '@/app/scene/frame';
import type { RobotBase } from '@/app/state/types';
import type { Assembly } from '@/cad/assembly/types';
import { lowestZ, solids } from '@/cad/common/lowest';
import { part } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import { rodrigues } from '@/core/math/linear/mat3';
import { type Transform, applyTransform, compose, identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import type { Grounding } from '@/scene/viewport/floor-lift';
import { Viewport } from '@/scene/viewport/viewport';

/** The animation loop, for a test to step: `loop.frame()` draws one frame. */
const loop = vi.hoisted(() => ({ frame: () => {} }));
vi.mock('@/scene/viewport/render-frame', () => ({ renderFrame: () => {} }));
vi.mock('@/scene/stage/post', () => ({ createPost: () => ({ ao: {}, setClipping() {} }) }));
vi.mock('@/scene/stage/renderer', async () => {
  const { Group, PerspectiveCamera, Scene, Vector3 } = await import('three');
  return {
    createStage: () => {
      const scene = new Scene(), root = new Group(), camera = new PerspectiveCamera(32, 1, 0.01, 50);
      camera.up.set(0, 0, 1);
      scene.add(root);
      const domElement = { style: {}, clientWidth: 400, clientHeight: 400, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) };
      return {
        scene, root, camera, controls: { target: new Vector3(), update() {} }, resize() {}, frame() {},
        renderer: { domElement, setAnimationLoop: (fn: () => void) => (loop.frame = fn) },
      };
    },
  };
});

export { loop };
/** For tests to call in place of the class: whoever imports that before this file gets the real stage. */
export const viewport = () => new Viewport({} as HTMLElement);

const mats = new MaterialSet();
export const POINT: Vec3 = [0.13, -0.08, 0.41];
export const FLAT: RobotBase = { x: 0, y: 0, yaw: 0 };

/** Two legs of different length under a frame that stands `tall` above its floor. */
export function robot(tall = 0.5): Assembly {
  const root = new THREE.Group();
  for (const [x, length] of [[0, 0.5], [0.3, 0.4]]) {
    const leg = new THREE.CylinderGeometry(0.05, 0.05, length, 24).rotateX(Math.PI / 2).translate(x, 0, 0.5 - tall - length / 2);
    root.add(part(leg, mats, 'shell', { label: 'leg', layer: 'housing' }));
  }
  return { kind: 'procedural', root, mats, modules: [], indicators: [], drawn: [], floorZ: -tall, update() {}, dispose() {} };
}

export const turned = (axis: Vec3, angle: number, p: Vec3): Transform => ({ R: rodrigues(axis, angle), p });
export const SQUAT = turned([0, 1, 0], 0.3, [0.02, 0.01, -0.12]);

export function stage(grounding: Grounding = 'settle', tall = 0.5) {
  const view = viewport(), lead = robot(tall), other = robot();
  view.setAssembly(lead, grounding);
  view.addBystander('r2', other, grounding, FLAT);
  view.refitStage();
  /** `place` is where the robot in control has got to, which the stage is drawn from. */
  const drawn = (a: Assembly, place: RobotBase): Vec3 => {
    a.root.updateWorldMatrix(true, true);
    const w = a.root.localToWorld(new THREE.Vector3(...POINT)), at = stageBase(place, { x: w.x, y: w.y, yaw: 0 });
    return [at.x, at.y, w.z - lead.floorZ];
  };
  const told = (key: string, body = identityTransform()) => applyTransform(compose(view.placeOf(key)!, body), POINT);
  return { view, lead, other, drawn, told };
}

/** Lowest point as a render would draw it. */
export const low = ({ root }: Assembly) => {
  root.updateWorldMatrix(true, true);
  return lowestZ(solids(root));
};
export const close = (a: Vec3, b: Vec3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));
