/** What Pick & place puts in the scene: the pads with the dots that show the arm's reach, the object, and its stands. */
import * as THREE from 'three';
import { compose } from '../../../core/math/linear/transform';
import type { Vec3 } from '../../../core/math/linear/vec';
import { type ReachCell, nearestReachable } from '../../../core/task/reach';
import type { PlanProblem, TaskClip, TaskObject } from '../../../core/task/types';
import { type Spot, TaskPads } from '../../../scene/overlays/handles/task-pads';
import type { Prop } from '../../../scene/stage/environment';
import { TaskProp } from '../../../scene/task/prop';
import { TaskStands } from '../../../scene/task/stands';
import type { Viewport } from '../../../scene/viewport/viewport';
import type { RobotSession } from '../../robots/session';
import { acting } from '../../stage/others/parked';
import type { Snapshot } from '../../state/live/bus';
import type { StudioState } from '../../state/types';
import type { TaskSetup } from './setup';
import { reachJob } from './spots/reach-job';

/** A part's footprint centre on the surface it stands on. */
export const baseOf = (p: Prop) => {
  const b = new THREE.Box3().setFromObject(p.object), c = b.getCenter(new THREE.Vector3());
  const paint = ((p.object as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined)?.color;
  return { label: p.label, size: p.size, base: [c.x, c.y, b.min.z] as Vec3, color: paint ? `#${paint.getHexString()}` : undefined };
};

export class TaskScene {
  /** The setting's loose part the pick starts from, hidden while the planned object stands in for it. */
  private part: Prop | null = null;
  private reach: ReachCell[] = [];
  /** Height the reach map was built at: the selected spot's. */
  private reachZ: number | null = null;
  private cancelReach = () => {};
  private readonly prop = new TaskProp();
  private readonly stands = new TaskStands();
  private readonly pads: TaskPads;

  constructor(
    private readonly viewport: Viewport,
    private readonly effectors: THREE.Object3D,
    private readonly setup: () => TaskSetup | null,
    onMove: (spot: Spot, p: Vec3, done: boolean) => void,
  ) {
    this.pads = new TaskPads(viewport.stage, onMove);
    this.pads.limit = (p, vertical) => this.limit(p, vertical);
    viewport.overlay.add(this.pads.group);
    viewport.stage.root.add(this.prop.group, this.stands.group);
  }

  /** The pointer is on the move arrows, so a click there is theirs. */
  get overGizmo(): boolean {
    return !!this.pads.gizmo.axis;
  }

  /** The reach map no longer holds: stop building it, and let the next refresh start a new one. */
  stopReach(): void {
    this.cancelReach();
    this.reachZ = null;
  }

  /** Back to an empty floor with the object of a newly loaded robot. */
  reset(object: TaskObject | null): void {
    this.showPart(null);
    this.prop.set(object);
    this.pads.setReach([], 0);
    this.reach = [];
  }

  setObject(object: TaskObject): void {
    this.prop.set(object);
  }

  /** The object stands in for `next` from now on; the part it stood in for comes back. */
  showPart(next: Prop | null): void {
    if (this.part) this.part.object.visible = true;
    this.part = next;
  }

  /** Where a spot dropped out of reach goes: the nearest reachable point on the same surface, if there is one. */
  nearest(p: Vec3): Vec3 | null {
    // The reach map only speaks for the height it was built at.
    const mapped = this.reachZ !== null && Math.abs(this.reachZ - p[2]) < 1e-6;
    let snap = mapped ? nearestReachable(this.reach, p) : null;
    // Don't slide a spot off the belt or bench it was set on.
    if (snap && Math.abs(this.viewport.supportBelow(snap[0], snap[1], snap[2]) - this.viewport.supportBelow(p[0], p[1], p[2])) > 1e-4) snap = null;
    return snap;
  }

  /** Everything as the studio has it now; `t` is null until the robot has its spots. */
  refresh(st: StudioState, t: TaskSetup | null, clip: TaskClip | null, problem: PlanProblem | null, rigs: RobotSession['rigs']): void {
    const does = acting(st), on = does === 'task' && !!t;
    this.pads.selected = st.task.moving;
    this.pads.show(on);
    // The gizmo and reach dots are for placing spots; over a running cycle they read as debug marks.
    const editing = on && !st.playing;
    this.pads.gizmo.getHelper().visible = editing;
    if (t) this.pads.setReach(editing ? this.reach : [], 0.011 * t.radius);
    this.prop.group.visible = on;
    this.stands.group.visible = on;
    if (this.part) this.part.object.visible = !on;
    // Limb markers grab a limb in IK and Trajectory; anywhere else they only read as holes in the robot.
    this.markers(st.mode === 'ik' || st.mode === 'trajectory');
    for (const rig of rigs) {
      if (rig?.payload) rig.payload.visible = does === 'physics';
      if (!on) rig?.grip?.set(rig.grip.rest);
    }
    if (!t) return;
    const bad = problem && problem.where !== 'path' ? problem.where : null;
    // Sized to be found at arm scale, not just to the (often small) object.
    const pad = Math.max(Math.hypot(t.object.size[0], t.object.size[1]) * 0.75, 0.035 * t.radius);
    this.pads.setSpots(st.task.pick, st.task.place, pad, bad);
    this.stands.set([st.task.pick, st.task.place].filter((p): p is Vec3 => !!p).map((p) => [p, this.viewport.supportBelow(p[0], p[1], p[2])]), pad);
    const at = st.task.pick;
    if (!clip && at) this.prop.place({ R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [at[0], at[1], at[2] + t.object.size[2] / 2] });
    if (on && !this.pads.gizmo.dragging) this.mapReach(t, (st.task.moving === 'pick' ? st.task.pick : st.task.place)?.[2] ?? t.surfaceZ);
  }

  /** Rebuild the reach dots when the selected spot sits at another height than the map. */
  private mapReach(t: TaskSetup, z: number): void {
    if (this.reachZ !== null && Math.abs(this.reachZ - z) < 1e-6) return;
    this.cancelReach();
    this.reachZ = z;
    this.reach = [];
    this.pads.setReach([], 0);
    this.cancelReach = reachJob(t, z, (cells) => ((this.reach = cells), this.pads.setReach(cells, 0.011 * t.radius)));
  }

  /** A dragged spot stays between the robot's floor and its reach, and lands on a surface lowered within a few millimetres of it. */
  private limit(p: Vec3, vertical: boolean): number {
    const t = this.setup();
    if (!t) return p[2];
    const z = Math.min(Math.max(p[2], t.floorZ), t.base[2] + t.radius);
    if (!vertical) return z;
    const below = this.viewport.supportBelow(p[0], p[1], z + 0.03 * t.radius);
    return below >= t.floorZ && Math.abs(z - below) < 0.03 * t.radius ? below : z;
  }

  /** Each marker, not the group: the Rubik controller owns the group's flag. */
  private markers(on: boolean): void {
    this.effectors.children.forEach((m) => (m.visible = on));
  }

  /** The jaws and the object at this moment of the cycle. */
  play(t: TaskSetup, clip: TaskClip, snap: Snapshot): void {
    t.rig.grip?.set(clip.at(snap.time).gap);
    const s = clip.object(snap.time);
    const hand = t.limb !== undefined ? snap.posed.limbs[t.limb] : snap.posed.frames;
    this.prop.place(s.held ? compose(hand.tip, s.offset) : s.pose);
  }
}
