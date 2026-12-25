/**
 * How the preset presents the hand: laid palm up against a wall, and framed. Only while the preset plays is the hand
 * shown palm up; the model, its collision checks and its floor stay in the upright frame they were built in.
 */
import * as THREE from 'three';
import { jointsFor } from '../../../../core/prosthesis/motors';
import { WallMount } from '../../../../scene/rubik/mount';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { RobotSession } from '../../../robots/session';
import type { HandMotion } from './fingers/motion';
import type { HandRig } from './rig/types';

/** Height of the hand's underside above the floor once it is bolted to the wall. */
const RAISED = 0.15;
/** Seconds to lie the hand down or stand it back up. */
const TURN = 0.9;
const ease = (x: number) => x * x * (3 - 2 * x);

export class Presentation {
  /** The palm-up turn for the hand being laid down. */
  private palmUp = new THREE.Quaternion();
  private readonly mount = new WallMount();
  /** Carries the presentation, so the cube inside it lives in the model frame like the hand. */
  private readonly presented = new THREE.Group();
  /** The session that was laid down, so a robot switch can stand it back up. */
  private laid: RobotSession | null = null;
  private lay = 0;
  private settled = false;
  private final = new THREE.Vector3();
  /** Where the hand's back end meets the wall, holder frame, and how big a flange it needs. */
  private readonly base = new THREE.Vector3();
  private baseRadius = 0.05;
  /** The cube's centre at rest once the hand lies down, holder frame. */
  private readonly rest = new THREE.Vector3();
  /** Takes the view back to where it was before the cube. */
  private back: (() => void) | null = null;

  constructor(
    private readonly viewport: Viewport,
    cube: THREE.Object3D,
    private readonly rig: (s: RobotSession) => HandRig | null,
    private readonly hand: (s: RobotSession) => HandMotion,
  ) {
    const holder = viewport.overlay.parent!;
    this.presented.add(cube);
    holder.add(this.presented, this.mount.group);
    this.presented.visible = this.mount.group.visible = false;
  }

  /** The hand lies all the way down. */
  get down(): boolean {
    return this.lay === 1;
  }

  showCube(on: boolean): void {
    this.presented.visible = on;
  }

  /** The preset comes on: remember the view to go back to. */
  begin(): void {
    if (this.back) return;
    this.back = this.viewport.keepView();
    this.settled = false;
  }

  /** Another robot takes the stage: a hand left lying down stands back up. */
  follow(s: RobotSession): void {
    if (this.laid && this.laid !== s) this.standUp(this.laid);
  }

  /** Put a laid-down hand straight back, at once (its robot is leaving the stage or being switched). */
  private standUp(s: RobotSession): void {
    if (s.collision) s.collision.floorTest = true;
    s.assembly.root.position.set(0, 0, 0);
    s.assembly.root.quaternion.identity();
    this.viewport.overlay.position.set(0, 0, 0);
    this.viewport.overlay.quaternion.identity();
    this.laid = null;
    this.lay = 0;
    this.presented.visible = this.mount.group.visible = false;
  }

  /** Where the laid-down hand sits: the cube's rest point over the stage origin, the hand's base against the wall. */
  private measure(s: RobotSession): void {
    const rig = this.rig(s)!;
    const hand = this.hand(s);
    const q = jointsFor(s.prosthesis!, hand.cradle, s.home);
    // Rows of the turn are the palm's axes in the model frame: thumb side to x, fingertips to y, palm normal up.
    const P = rig.palmFrame(q).R, A = rig.axes;
    const col = (j: number) => new THREE.Vector3(...[0, 1, 2].map((i) => P[3 * i] * A[j] + P[3 * i + 1] * A[3 + j] + P[3 * i + 2] * A[6 + j]));
    const [e1, e2, e3] = [0, 1, 2].map(col);
    this.palmUp.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3).transpose());
    const root = s.assembly.root;
    root.position.set(0, 0, 0);
    root.quaternion.copy(this.palmUp);
    root.parent!.updateMatrixWorld(true);
    const holder = root.parent!.getWorldPosition(new THREE.Vector3());
    const box = new THREE.Box3().setFromObject(root).translate(holder.clone().negate());
    const c = new THREE.Vector3(...hand.palm(q).p).applyQuaternion(this.palmUp);
    this.final.set(-c.x, -c.y, s.assembly.floorZ + RAISED - box.min.z);
    this.rest.set(0, 0, c.z + this.final.z);
    // What meets the wall: the hand's cross-section within a centimetre of its back end.
    const end = new THREE.Box3();
    const v = new THREE.Vector3();
    root.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const at = mesh.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).sub(holder);
        if (v.y < box.min.y + 0.01) end.expandByPoint(v);
      }
    });
    const centre = end.getCenter(new THREE.Vector3()).add(this.final);
    this.base.set(centre.x, box.min.y + this.final.y, centre.z);
    this.baseRadius = Math.min(Math.max(0.55 * Math.max(end.max.x - end.min.x, end.max.z - end.min.z), 0.025), 0.08);
  }

  private place(s: RobotSession, k: number): void {
    const e = ease(k);
    const q = new THREE.Quaternion().slerp(this.palmUp, e);
    const p = this.final.clone().multiplyScalar(e);
    for (const o of [s.assembly.root, this.viewport.overlay, this.presented]) {
      o.position.copy(p);
      o.quaternion.copy(q);
    }
    // Mid-turn the hand would swing through the floor; lift it clear.
    if (k > 0 && k < 1) {
      s.assembly.root.updateMatrixWorld(true);
      const holder = s.assembly.root.parent!.getWorldPosition(new THREE.Vector3());
      const low = new THREE.Box3().setFromObject(s.assembly.root).min.z - holder.z;
      const dip = s.assembly.floorZ + 0.01 * e - low;
      if (dip > 0) for (const o of [s.assembly.root, this.viewport.overlay, this.presented]) o.position.z += dip;
    }
    // The wall rises out of the floor as the hand lies down onto it.
    this.mount.group.visible = k > 0;
    this.mount.group.scale.set(1, 1, Math.max(e, 1e-3));
    this.mount.group.position.z = s.assembly.floorZ * (1 - e);
    if (k > 0 && !this.mount.group.children.length) this.mount.set(this.base, this.baseRadius, s.assembly.floorZ);
  }

  /** One frame: lie the hand down while it is wanted on show, and stand it back up once it isn't. */
  animate(s: RobotSession, want: boolean, dt: number): void {
    if (want && !this.laid) {
      this.mount.clear();
      this.measure(s);
      this.laid = s;
      if (s.collision) s.collision.floorTest = false;
    }
    if (!this.laid) return;
    const before = this.lay;
    this.lay = Math.min(1, Math.max(0, this.lay + (want ? dt : -dt) / TURN));
    if (this.lay !== before || want) this.place(s, this.lay);
    if (want && this.lay === 1 && !this.settled) {
      this.settled = true;
      this.frameCube(s);
    }
    if (!want && this.lay === 0) {
      this.standUp(s);
      this.viewport.refitStage();
      this.back?.();
      this.viewport.stage.controls.update();
      this.back = null;
    }
  }

  /** Three-quarters from the thumb and fingertips' side and a little above: the cube in front, the wall behind. */
  private frameCube(s: RobotSession): void {
    const rig = this.rig(s);
    const k = rig?.scale ?? 1;
    const { camera, controls } = this.viewport.stage;
    const holder = this.viewport.overlay.parent!;
    const target = holder.localToWorld(this.rest.clone().add(new THREE.Vector3(0, -0.06 * k, -0.02 * k)));
    const half = Math.min(camera.fov / 2, THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)));
    const distance = (0.2 * k) / Math.tan(THREE.MathUtils.degToRad(half));
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(new THREE.Vector3(rig?.mirror ? -0.82 : 0.82, 0.42, 0.5).normalize(), distance);
    controls.update();
  }
}
