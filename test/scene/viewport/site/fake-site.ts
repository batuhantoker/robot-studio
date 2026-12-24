/** A built stage to look at without WebGL: boxes on its floor, a canvas to point at, and the camera over it. */
import * as THREE from 'three';
import type { Solid } from '@/core/site/kind';
import { Aim } from '@/scene/site/aim';
import { extent } from '@/scene/site/extent';
import type { Stage } from '@/scene/stage/renderer';
import { SiteCamera } from '@/scene/viewport/site/camera';

export const SIZE = { width: 1440, height: 900 };
const box = (x: number, y: number, size: Solid['size'], yaw = 0): Solid => ({ part: 'box', shape: 'box', at: { x, y, z: 0, yaw }, size });
/** A line of 20 m with benches beside it. */
export const LINE = [box(0, 1.2, [20, 0.6, 0.9]), box(-6, -3, [1.5, 0.75, 0.9]), box(5, 4, [1.5, 0.75, 0.9], 0.5)];

/** `robots` stand on the stage too, and panels leave `room` of the canvas free. */
export function siteCamera({ solids = LINE, robots = [] as THREE.Object3D[], room = { x: 1, y: 1 } } = {}) {
  const canvas = Object.assign(new EventTarget(), { setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, ...SIZE }) });
  const camera = new THREE.PerspectiveCamera(32, SIZE.width / SIZE.height, 0.01, 50);
  camera.up.set(0, 0, 1);
  camera.position.set(1.2, -1.4, 0.9);
  const controls = { target: new THREE.Vector3(0, 0, 0.3), enabled: true, enableRotate: true, enablePan: true, enableZoom: true, maxPolarAngle: Math.PI, update() {} };
  const stage = { camera, controls, renderer: { domElement: canvas } } as unknown as Stage;

  const group = new THREE.Group(), boxes = solids.map((s) => extent([s])), bounds = boxes.reduce((all, b) => all.union(b), new THREE.Box3());
  for (const { at, size: [l, w, h] } of solids) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(l, w, h));
    mesh.position.set(at.x, at.y, at.z + h / 2);
    mesh.rotation.z = at.yaw;
    group.add(mesh);
  }
  group.updateMatrixWorld(true);
  const site = { group, solids, boxes, bounds, look() {} }, aim = new Aim(stage, group), now = { shown: true, working: true };
  const view = new SiteCamera(stage, site, aim, { robots: () => robots, room: () => room }, () => now.shown);

  const frames = (n = 60) => {
    for (let i = 0; i < n; i++) {
      view.step(1 / 60);
      view.look();
    }
  };
  const send = (type: string, on: object) => canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, pointerType: 'mouse', button: 0, ...on }));
  /** The spot on the bare floor under a pixel, and how many pixels from another it is drawn now. */
  const floor = (x: number, y: number) => {
    const { from, dir } = aim.ray(x, y), t = -from[2] / dir[2];
    return new THREE.Vector3(...from).addScaledVector(new THREE.Vector3(...dir), t);
  };
  const off = (spot: THREE.Vector3, x: number, y: number) => {
    const p = aim.pixel(spot.toArray())!;
    return Math.hypot(p.x - x, p.y - y);
  };
  return { view, stage, camera, controls, site, now, frames, send, floor, off, enter: () => view.enter(() => now.working) };
}
