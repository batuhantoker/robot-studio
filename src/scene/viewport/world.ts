/** What the robots stand in: the studio set or a flight world, drawn from the active robot's placement and moved as it is driven. */
import type * as THREE from 'three';
import { ORIGIN, reanchorPoint, relativeBase, stageBase } from '../../app/stage/frame';
import type { RobotBase } from '../../app/state/types';
import { rodrigues } from '../../core/math/linear/mat3';
import { type Transform, compose } from '../../core/math/linear/transform';
import { BACKDROP_LAYER } from '../stage/backdrop';
import type { Studio } from '../stage/lights';
import type { Stage } from '../stage/renderer';
import { BACKDROPS, DEFAULT_SURROUNDINGS, type Surroundings, backdropCss } from '../stage/surroundings';

export class World {
  /** The active robot's placement on the stage, and how far Pilot has driven it from there. */
  private anchor: RobotBase = { ...ORIGIN };
  private drive: RobotBase = { ...ORIGIN };
  /** A flight world standing in for the studio set while an aerial robot flies. */
  private flight: THREE.Object3D | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly studio: Studio,
    private readonly bystanders: THREE.Object3D,
    private readonly aoHidden: THREE.Object3D[],
    private readonly active: { readonly floorZ: number },
  ) {
    stage.scene.add(studio.group);
    stage.camera.layers.enable(BACKDROP_LAYER);
    this.setSurroundings(DEFAULT_SURROUNDINGS);
  }

  /** Backdrop (the canvas is transparent over it) and floor, with the light rig to match. */
  setSurroundings(s: Surroundings): void {
    this.studio.apply(s, this.stage.scene);
    this.stage.renderer.domElement.style.background = backdropCss(BACKDROPS[s.backdrop]);
  }

  /** The active robot's placement on the stage. */
  get placement(): RobotBase {
    return this.anchor;
  }

  get flying(): boolean {
    return !!this.flight;
  }

  /**
   * How far the active robot has moved from its placement (m, rad), as Pilot drives it. The robot stays at the
   * origin and everything that belongs to the world (setting, floor pattern, other robots) is drawn the other way.
   */
  setShift(x: number, y: number, yaw: number): void {
    this.drive = { x, y, yaw };
    this.applyShift();
  }

  /** Remember the view as the stage has it; the function returned brings it back, whichever robot is in control by then. */
  keepView(): () => void {
    const { camera, controls } = this.stage, from = stageBase(this.anchor, this.drive), { floorZ } = this.active;
    const kept = [camera.position, controls.target].map((p) => p.clone());
    return () => {
      const to = stageBase(this.anchor, this.drive), { floorZ: now } = this.active;
      [camera.position, controls.target].forEach((p, i) => p.set(...reanchorPoint(from, to, kept[i].x, kept[i].y), kept[i].z + now - floorZ));
    };
  }

  /** The stage's floor is the active robot's own: the view stays with it through a change of that. */
  onFloor(change: () => void): void {
    const hold = this.keepView();
    change();
    hold();
  }

  /** Make `base` the active robot's placement; the camera moves with the frame so the view holds still. */
  setAnchor(base: RobotBase): void {
    const hold = this.keepView();
    this.anchor = { ...base };
    this.drive = { ...ORIGIN };
    hold();
    this.stage.controls.update();
    this.applyShift();
  }

  /** Swap the studio set (lights, floor, backdrop, setting, other robots) for a flight world; null brings it back. */
  setFlight(world: THREE.Object3D | null): void {
    if (world === this.flight) return;
    if (this.flight) {
      this.stage.scene.remove(this.flight);
      this.aoHidden.splice(this.aoHidden.indexOf(this.flight), 1);
    }
    this.flight = world;
    if (world) {
      this.stage.scene.add(world);
      this.aoHidden.push(world);
    }
    this.studio.group.visible = this.bystanders.visible = !world;
  }

  /** What is drawn at `drawn`, on the stage. */
  onStage(drawn: Transform): Transform {
    const { x, y, yaw } = stageBase(this.anchor, this.drive);
    return compose({ R: rodrigues([0, 0, 1], yaw), p: [x, y, 0] }, drawn);
  }

  private applyShift(): void {
    const at = stageBase(this.anchor, this.drive);
    this.studio.shift(at.x, at.y, at.yaw);
    const origin = relativeBase(at, ORIGIN);
    this.bystanders.position.set(origin.x, origin.y, 0);
    this.bystanders.rotation.z = origin.yaw;
    this.bystanders.updateMatrixWorld(true);
  }
}
