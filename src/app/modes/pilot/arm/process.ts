/** The tool that runs, on the arm being steered: Space starts and stops it, and what it lays stays where its tip went. */
import * as THREE from 'three';
import type { Laid, RunControl } from '../../../../cad/parts/effectors/types';
import { type Mat3, matVec } from '../../../../core/math/linear/mat3';
import { type Vec3, cross } from '../../../../core/math/linear/vec';
import { Trace } from '../../../../scene/task/trace';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { Studio } from '../../../studio/studio';
import type { RunState } from './state';
import type { ArmTool } from './tool';

/** Seconds a tool takes to come up to speed, and to stop. */
const RAMP = 0.35;
/** Paint does not span a drop deeper than this (m). */
const DROP = 0.02;
const SHARES = [1, 0.7, 0.45];

export class Process {
  on = false;
  /** It would lay something, but there is no surface near enough. */
  private far = false;
  private power = 0;
  private t = 0;
  private trace: { of: Laid; is: Trace } | null = null;

  constructor(private readonly viewport: Viewport, private readonly tool: ArmTool, private readonly changed: () => void) {}

  get run(): RunControl | null {
    return this.tool.rig?.run ?? null;
  }

  state(): RunState {
    return { runs: this.run?.label, running: this.on, far: this.far };
  }

  /** Start or stop it; false where there is nothing to run. */
  toggle(): boolean {
    if (!this.run) return false;
    this.on = !this.on;
    // One that does a thing at a time starts anew; others go on from how they stood.
    if (!this.power && this.run.lays?.after) this.t = 0;
    return true;
  }

  /** Still at once, before the tool is let go of. */
  stop(): void {
    this.on = this.far = false;
    this.power = this.t = 0;
    this.run?.set(0, 0, Infinity);
    this.run?.glow?.removeFromParent();
    this.trace?.is.lift();
  }

  exit(): void {
    this.stop();
    this.wipe();
  }

  /** Take away all it has laid. */
  wipe(): void {
    this.trace?.is.dispose();
    this.trace = null;
  }

  /** One frame of it, with the arm posed at `q`. */
  work(q: number[], dt: number): void {
    const { run, tool } = this;
    this.trace?.is.update(dt);
    if (!run || (!this.on && !this.power)) return;
    const step = dt / RAMP, { p, R } = tool.at(q), out = matVec(R, tool.rig!.tool.approach);
    this.power = Math.min(1, Math.max(0, this.power + (this.on ? step : -step)));
    this.t += this.power * dt;
    const tip = tool.toWorld(p), ahead = new THREE.Vector3(...out).transformDirection(this.viewport.overlay.matrixWorld), room = this.room(tip, ahead);
    run.set(this.power, this.t, room);
    if (run.glow) this.shine(run.glow, p, R, out);
    if (run.lays) this.lay(run.lays, tip.addScaledVector(ahead, room), ahead.negate(), room);
  }

  /** Light and mist go among the overlays, which ambient occlusion passes over: it would shade their planes as solid. */
  private shine(glow: THREE.Object3D, p: Vec3, R: Mat3, out: Vec3): void {
    if (!this.power) return void glow.removeFromParent();
    this.viewport.overlay.add(glow);
    const side = matVec(R, this.tool.rig!.tool.side), axes = [side, out, cross(side, out)].map((v) => new THREE.Vector3(...v));
    glow.position.set(...p);
    glow.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axes[0], axes[1], axes[2]));
  }

  private lay(what: Laid, at: THREE.Vector3, up: THREE.Vector3, room: number): void {
    const isNear = room <= what.within;
    // One that presses against its own arm does its work in the air too.
    this.far = this.on && !isNear && !this.run?.behind;
    if (!this.on || this.far || this.t < (what.after ?? 0)) return this.trace?.is.lift();
    if (isNear) this.marks(what, at, up, room);
    if (!what.after) return;
    this.on = false;
    this.changed();
  }

  private marks(what: Laid, at: THREE.Vector3, up: THREE.Vector3, room: number): void {
    // Each arm has a tool of its own; those that lay the same go on with the same trace.
    if (this.trace?.of.look !== what.look || this.trace.of.wide !== what.wide) {
      this.wipe();
      this.trace = { of: what, is: new Trace(what) };
      // Rides with the world: a robot that drives stays where it is, and the world moves.
      this.viewport.bystanders.add(this.trace.is.mesh);
    }
    const frame = this.viewport.bystanders, wider = 1 + (room * (what.spread ?? 0)) / what.wide, share = what.spread ? this.lies(at, up, (what.wide * wider) / 2) : 1;
    if (share) this.trace.is.lay(frame.worldToLocal(at), up.transformDirection(frame.matrixWorld.clone().invert()), wider * share);
    else this.trace.is.lift();
  }

  /** How much of a round patch of this radius lies on the surface at `at`: what goes past an edge does not stay there. */
  private lies(at: THREE.Vector3, up: THREE.Vector3, r: number): number {
    const x = new THREE.Vector3(up.y, up.z, up.x).cross(up).normalize(), z = x.clone().cross(up), down = up.clone().negate();
    const rim = [x, z].flatMap((v) => [v, v.clone().negate()]);
    return SHARES.find((share) => rim.every((v) => this.room(at.clone().addScaledVector(v, share * r).addScaledVector(up, DROP), down) < 2 * DROP)) ?? 0;
  }

  /** How far it is from the tip to what stands ahead, or to the floor (m). */
  private room(tip: THREE.Vector3, ahead: THREE.Vector3): number {
    const { viewport } = this, hit = viewport.sceneryHit(new THREE.Ray(tip.clone(), ahead)), floor = viewport.supportBelow(tip.x, tip.y, -1e6);
    return Math.min(hit ? hit.point.distanceTo(tip) : Infinity, ahead.z < -1e-3 ? Math.max(0, (floor - tip.z) / ahead.z) : Infinity);
  }
}

/** What was laid goes with the bench or table it lies on: `wipe` it once another setting is chosen, or something on the built stage is changed. */
export function wipeWithSetting(store: Studio['store'], wipe: () => void): void {
  const placeOf = ({ surroundings: { environment }, site }: Studio['store']['state']) => (environment === 'built' ? site.items : environment);
  let was = placeOf(store.state);
  store.on(['surroundings', 'site'], (s) => {
    if (placeOf(s) !== was) wipe();
    was = placeOf(s);
  });
}
