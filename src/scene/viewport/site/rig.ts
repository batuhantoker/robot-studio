/** Holds the studio's camera while a built stage is shown: in the stage's frame, above its floor, near what stands there, and with planes to suit. */
import * as THREE from 'three';
import type { SiteView } from '../../site/view';
import type { Stage } from '../../stage/renderer';
import { DOWN, LENS, type Look, axes, eyeOf, lookFrom } from './look';
import { gapToModel, gapToSolids } from './sight';

/** Looking down, the camera stays this high (m) and the lens does the rest. The editor's rays reach 200 m. */
const HIGH = 180;
/** Half the height of the closest view, how low the camera comes, and how far from all that stands there it may look (m). */
const CLOSEST = 0.04, LOW = 0.1, EDGE = 4;
/** Floor to each side of a robot that counts as part of the place (m). */
const FLOOR = 1.4;
/** How far a thing may stick out of its solids, and how near people and goods may pass the camera (m). */
const DETAIL = 0.08, PASSING = 0.5;
const FAR = 1000;

const { clamp, degToRad, radToDeg } = THREE.MathUtils;

export class Rig {
  /** Which side the picture is seen from while the camera looks straight down, as a look's `turn`; null while it doesn't. */
  down: number | null = null;
  /** Off while fingers do something else than turn the view. */
  turns = true;
  /** The controls as the rest of the studio has them. */
  private own: Partial<Stage['controls']> | null = null;

  constructor(
    private readonly stage: Pick<Stage, 'camera' | 'controls'>,
    private readonly site: Pick<SiteView, 'group' | 'solids' | 'bounds'>,
    private readonly robots: () => THREE.Object3D[],
  ) {}

  /** The camera and its target, in the scene's frame. */
  get placed(): THREE.Vector3[] {
    return [this.stage.camera.position, this.stage.controls.target].map((p) => p.clone());
  }

  look(placed = this.placed, lens = Math.tan(degToRad(this.stage.camera.fov / 2))): Look {
    const [eye, target] = placed.map((p) => this.site.group.worldToLocal(p.clone()));
    return lookFrom(eye, target, lens);
  }

  /** Just so, as a move passes through it. */
  place(look: Look): void {
    const { camera, controls } = this.stage, { group } = this.site;
    camera.position.copy(group.localToWorld(eyeOf(look)));
    controls.target.copy(group.localToWorld(look.target.clone()));
    camera.fov = radToDeg(2 * Math.atan(look.lens));
    camera.lookAt(controls.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** The nearest to `look` that the camera may have. */
  within(look: Look): Look {
    const range = this.range(), { x, y } = range.getSize(new THREE.Vector3());
    const size = clamp(look.size, CLOSEST, (0.7 * Math.hypot(x, y) + 3) / Math.min(1, this.stage.camera.aspect));
    const target = range.expandByScalar(EDGE).clampPoint(look.target, new THREE.Vector3());
    if (this.down !== null) return { target, turn: this.down, lift: DOWN, size, lens: size / HIGH };
    const to = { ...look, target, size, lens: LENS };
    target.z += Math.max(LOW - eyeOf(to).z, 0);
    return to;
  }

  put(look: Look): void {
    this.place(this.within(look));
  }

  /** Along the floor by so many metres, to the right of the picture and up in it. */
  shift(right: number, up: number): void {
    const now = this.look(), [{ x, y }] = axes(now);
    now.target.x += x * right - y * up;
    now.target.y += y * right + x * up;
    this.put(now);
  }

  /** The floor round every robot, or round the middle of the stage without any. */
  floors(): THREE.Box3[] {
    const spots = this.robots().map((r) => this.site.group.worldToLocal(r.getWorldPosition(new THREE.Vector3())).setZ(0));
    return (spots.length ? spots : [new THREE.Vector3()]).map((p) => new THREE.Box3().setFromCenterAndSize(p, new THREE.Vector3(2 * FLOOR, 2 * FLOOR, 0)));
  }

  /** Where there is something to look at. */
  range(): THREE.Box3 {
    return this.floors().reduce((box, floor) => box.union(floor), this.site.bounds.clone());
  }

  /** The controls only turn the view, no lower than the floor, and not while it looks straight down. */
  take(): void {
    const { controls } = this.stage, { target, size, lens } = this.look();
    this.own ??= { enableRotate: controls.enableRotate, enablePan: controls.enablePan, enableZoom: controls.enableZoom, maxPolarAngle: controls.maxPolarAngle };
    const maxPolarAngle = Math.acos(clamp(((LOW - target.z) * lens) / size, -1, 0.99));
    Object.assign(controls, { enableRotate: this.turns && this.down === null, enablePan: false, enableZoom: false, maxPolarAngle });
  }

  /** The studio's own controls and planes again. */
  release(): void {
    if (!this.own) return;
    const { camera, controls } = this.stage, far = camera.position.distanceTo(controls.target);
    Object.assign(controls, this.own);
    this.own = null;
    [camera.near, camera.far] = [far / 200, far * 20];
    camera.updateProjectionMatrix();
  }

  /** What is left of the last turn comes to a stop. */
  still(): void {
    const { controls } = this.stage;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
  }

  /** Planes that cut nothing off, and tell a belt from the frame under it at the far end of a hall. */
  planes(): void {
    const { camera } = this.stage, { group, solids, bounds } = this.site, eye = group.worldToLocal(camera.position.clone());
    const passing = Math.max(bounds.isEmpty() ? Infinity : bounds.distanceToPoint(eye) - 1, PASSING);
    const gap = Math.min(eye.z, passing, gapToSolids(solids, eye) - DETAIL, ...this.robots().map((r) => gapToModel(r, camera.position)));
    [camera.near, camera.far] = [Math.max(0.7 * gap, 0.01), FAR];
    camera.updateProjectionMatrix();
  }
}
