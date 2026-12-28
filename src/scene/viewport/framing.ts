/** Where the camera looks: fits the robots into what panels and sheets leave of the stage, and holds them there as they open. */
import * as THREE from 'three';
import { solidBox } from '../../cad/common/lowest';
import type { Vec3 } from '../../core/math/linear/vec';
import { SIDE, fitDistance } from '../stage/fit';
import type { Stage } from '../stage/renderer';
import { OPEN_LENS, fitLens } from './explode-fit';
import type { SiteCamera } from './site/camera';
import { corners } from './site/look';
import { openSide } from './site/sight';

/** The robot in control: its model, and the holder that carries its placement. */
interface Subject {
  readonly root: THREE.Object3D | null;
  readonly holder: THREE.Object3D;
}

/** What has to be seen of a box: its middle, and its corners moved in by this share. */
const INNER = 0.4;

export class Framing {
  /** What the lens holds to keep an opened robot in frame, what the robot filled before it opened, and the explode that was fitted. */
  private lens = OPEN_LENS;
  private closed: THREE.Box3 | null = null;
  private lensAt = 0;
  private inset = { bottom: 0, left: 0, right: 0 };
  private insetNow = { bottom: 0, left: 0, right: 0 };

  /** `hides` says whether something on the stage that is built stands between the eye and a point. */
  constructor(private readonly stage: Stage, private readonly active: Subject, private readonly site: SiteCamera, private readonly hides: (eye: THREE.Vector3, p: THREE.Vector3) => boolean) {}

  /** Frame the camera on every robot on the stage. */
  frameAll(models: THREE.Object3D[]): void {
    const box = new THREE.Box3();
    for (const root of models) solidBox(root, box);
    if (!box.isEmpty()) this.site.aside(() => this.frameSphere(box), box);
  }

  private frameSphere(box: THREE.Box3): void {
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    // Fit into what panels and sheets leave of the stage; frame() fits the whole canvas.
    const { camera, renderer } = this.stage;
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    const v = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const half = (width: number, height: number) => Math.min(Math.atan(v * height / Math.max(h, 1)), Math.atan(v * width / Math.max(h, 1)));
    const free = half(Math.max(1, w - this.inset.left - this.inset.right), Math.max(1, h - this.inset.bottom));
    this.stage.frame(sphere.radius * Math.sin(half(w, h)) / Math.sin(free), sphere.center, undefined, this.side(sphere, [box]));
  }

  /** From where what is in the middle of these boxes can be seen past what stands round it. */
  private side({ radius }: THREE.Sphere, boxes: readonly THREE.Box3[]): THREE.Vector3 {
    const points = boxes.flatMap((box) => { const c = box.getCenter(new THREE.Vector3()); return [c, ...corners(box).map((p) => p.lerp(c, INNER))]; });
    return openSide(SIDE, points, radius / Math.sin(THREE.MathUtils.degToRad(this.stage.camera.fov / 2)), this.hides);
  }

  /** Frame the camera on an arbitrary box (e.g. a workspace envelope) plus the robot. */
  fitBox(box: THREE.Box3): void {
    if (!this.active.root || box.isEmpty()) return;
    const asked = box.clone(), robot = solidBox(this.active.root), sphere = box.union(robot).getBoundingSphere(new THREE.Sphere());
    this.site.aside(() => this.stage.frame(sphere.radius, sphere.center, { box, room: this.room() }, this.side(sphere, [asked, robot])));
  }

  /** Frame the camera on the robot as currently posed, of which `sphere` is the bounding sphere. */
  fit(sphere: THREE.Sphere): void {
    if (!this.active.root) return;
    const box = solidBox(this.active.root);
    this.site.aside(() => this.stage.frame(sphere.radius, sphere.center, { box, room: this.room() }, this.side(sphere, [box])), box);
  }

  /** Straight back from where the camera looks, as far as the whole robot needs to fit into what is uncovered. */
  backOff(): void {
    const { camera, controls } = this.stage, { root } = this.active;
    if (!root) return;
    const dir = camera.position.clone().sub(controls.target), at = dir.length();
    const far = fitDistance(solidBox(root), controls.target, dir.normalize(), camera, this.room());
    if (far <= at) return;
    camera.position.copy(controls.target).addScaledVector(dir, far);
    controls.update();
  }

  /** Reframe on `frame` plus the robot, but only when one of `check` is off-screen or behind what covers it. */
  keepInView(check: THREE.Vector3[], frame = check): void {
    const { clientWidth: w, clientHeight: h } = this.stage.renderer.domElement, { bottom, left, right } = this.inset;
    const from = (margin: number, covered: number, size: number) => Math.max(-margin, (2 * covered) / Math.max(size, 1) - 1);
    const off = check.some((p) => {
      const n = p.clone().project(this.stage.camera);
      return n.x < from(0.92, left, w) || -n.x < from(0.92, right, w) || n.y < from(0.88, bottom, h) || n.y > 0.88 || n.z > 1;
    });
    if (off) this.fitBox(new THREE.Box3().setFromPoints(frame));
  }

  /** The same for points on the robot's placement, as a body pose gives them. */
  keepPlacedInView(points: Vec3[]): void {
    this.active.holder.updateWorldMatrix(true, false);
    this.keepInView(points.map((p) => this.active.holder.localToWorld(new THREE.Vector3(...p))));
  }

  /** Keep the scene centred in what a bottom sheet or side bars leave of the stage; eases like they slide. */
  setInsets(bottom: number, left: number): void {
    this.inset = { ...this.inset, bottom: Math.max(0, bottom), left: Math.max(0, left) };
  }

  /** Room a stage panel takes on the right; separate from setInsets, which the phone layout calls on every change. */
  setPanelInset(right: number): void {
    this.inset = { ...this.inset, right: Math.max(0, right) };
  }

  /** Share of the canvas the dock, sheets and side panels leave uncovered, by width and height. */
  room(): { x: number; y: number } {
    const { clientWidth: w, clientHeight: h } = this.stage.renderer.domElement;
    const { bottom, left, right } = this.inset;
    return { x: Math.max(0.2, 1 - (left + right) / Math.max(w, 1)), y: Math.max(0.2, 1 - bottom / Math.max(h, 1)) };
  }

  /** Move the view on towards the insets asked for. */
  applyInset(dt: number): void {
    const k = Math.min(1, dt * 14);
    for (const side of ['bottom', 'left', 'right'] as const) {
      this.insetNow[side] += (this.inset[side] - this.insetNow[side]) * k;
      if (Math.abs(this.inset[side] - this.insetNow[side]) < 0.5) this.insetNow[side] = this.inset[side];
    }
    const { camera, renderer } = this.stage;
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    const { bottom, left, right } = this.insetNow;
    const lift = (this.lens.lift * h) / 2;
    // The view window moves half an inset, which centres the scene in the uncovered part.
    if ((bottom > 0 || left > 0 || right > 0 || lift !== 0) && h > 0) camera.setViewOffset(w, h, (right - left) / 2, bottom / 2 + lift, w, h);
    else if (camera.view?.enabled) camera.clearViewOffset();
  }

  /** Another robot is in control: fit the lens to it on the next frame. */
  reset(): void {
    this.closed = null;
    this.lensAt = -1;
  }

  /** What the robot fills before it opens; call as explode leaves 0. */
  rememberClosed(): void {
    if (this.active.root) this.closed = solidBox(this.active.root);
  }

  /** Only as explode moves: once it rests, the view is the user's to zoom and turn. */
  fitOpened(explode: number): void {
    if (explode === this.lensAt || !this.active.root) return;
    this.lensAt = explode;
    const { camera, controls } = this.stage;
    camera.updateMatrixWorld();
    this.lens = explode > 0.001 ? fitLens(this.closed, solidBox(this.active.root), camera, controls.target, this.room()) : OPEN_LENS;
    camera.zoom = this.lens.zoom;
    camera.updateProjectionMatrix();
  }
}
