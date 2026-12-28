/** Pick and place for the loaded arm: finds its spots, plans the cycle, and replans as they move. */
import type { Vec3 } from '../../../core/math/linear/vec';
import { partWidths } from '../../../core/task/objects';
import { isClip } from '../../../core/task/plan/check';
import type { PlanProblem, TaskClip } from '../../../core/task/types';
import type { Spot } from '../../../scene/overlays/handles/task-pads';
import type { Prop } from '../../../scene/stage/environment';
import type { RobotSession } from '../../robots/session';
import { acting } from '../../stage/others/parked';
import type { Snapshot } from '../../state/live/bus';
import type { Studio } from '../../studio/studio';
import { toolLimb } from './limb';
import { missingTool } from './missing-tool';
import { planBetween } from './plan';
import { TaskScene, baseOf } from './scene';
import { type Arranged, type TaskSetup, taskSetup, wholeBody } from './setup';
import { bindFloorClicks } from './spots/floor-click';
import { layoutJob } from './spots/layout-job';
import { partPick } from './spots/part-pick';

export class TaskController {
  clip: TaskClip | null = null;
  problem: PlanProblem | null = null;
  setup: TaskSetup | null = null;
  /** Set when no floor or stand height gives this arm a contact-free grasp. */
  private noLayout: string | null = null;
  /** The search for spots can take seconds, so it waits for the user to enter Pick & place, never a robot's load. */
  private laidOut = false;
  private cancelLayout: (() => void) | null = null;
  /** A load that asked for fresh spots, waiting for its layout. */
  private fresh = false;
  private timer = 0;
  /** The tools of the robot last in control: one just left still has its jaws to open and its test load to put away. */
  private rigs: RobotSession['rigs'] = [];
  private readonly scene: TaskScene;
  private readonly listeners: (() => void)[] = [];

  constructor(private readonly studio: Studio) {
    const { store, viewport } = studio;
    this.scene = new TaskScene(viewport, studio.overlays.effectors.group, () => this.setup, (spot, p, done) => this.move(spot, p, done));
    bindFloorClicks(viewport.stage, () => (acting(store.state) === 'task' && this.laidOut && !this.scene.overGizmo ? this.setup : null),
      () => viewport.robotBodies(), (ray) => viewport.sceneryHit(ray), (p) => this.move(store.state.task.moving, p, true));
    // The viewport fits the setting to a new robot after this event; spots are chosen against that. A frame may come first, with no cycle for it yet.
    store.on(['sessionVersion'], () => ((this.clip = null), (this.laidOut = false), setTimeout(() => this.load(), 0)));
    // On a multi-limb robot the focused arm is the one that works.
    store.on(['focus'], () => this.setup?.limb !== undefined && studio.session && toolLimb(studio.session, store.state.focus) !== this.setup.limb && this.load());
    store.on(['task'], () => (this.refresh(), this.schedule()));
    store.on(['mode', 'duty', 'playing'], () => (this.layOut(), this.refresh()));
    // What was built since the last visit may stand on a spot.
    store.on(['mode', 'duty'], (s) => acting(s) === 'task' && this.laidOut && viewport.site.visible && this.reseat());
    // The viewport rebuilds the setting in its own listener; measure what stands under the spots after it.
    store.on(['surroundings'], () => setTimeout(() => (this.reseat(), this.refresh()), 0));
    studio.bus.on((snap) => this.sync(snap), 1000);
    this.refresh();
  }

  available = () => !!this.setup;
  /** Why pick and place is off for this robot. */
  missing = (): string => missingTool(this.studio.session, this.studio.store.state.library);
  object = () => this.setup?.object.label ?? null;
  onChange = (fn: () => void) => void this.listeners.push(fn);
  status(): { text: string; bad: boolean; busy?: boolean } {
    if (this.studio.store.state.duty === 'on') return { text: 'Play has it work between two spots of your own', bad: false };
    if (this.setup && !this.laidOut) return { text: `Finding spots for the ${this.setup.object.label.toLowerCase()}…`, bad: false, busy: true };
    if (this.problem) return { text: this.problem.message, bad: true };
    if (this.noLayout) return { text: this.noLayout, bad: true };
    if (!this.clip) return { text: 'Place both spots', bad: true };
    const hand = this.setup?.label ? `${this.setup.label} · ` : '';
    return { text: `${hand}${this.clip.period.toFixed(1)} s cycle · drag the arrows (up too), or click the floor, a table or a belt`, bad: false };
  }

  private load(reset = false): void {
    this.scene.stopReach();
    this.cancelLayout?.();
    this.cancelLayout = null;
    const s = this.studio.session;
    const t = (this.setup = s ? taskSetup(s, this.studio.store.state.focus) : null);
    this.studio.viewport.props().suit(t && partWidths(t.object, t.rig.grip!));
    this.laidOut = false;
    this.fresh ||= reset;
    this.clip = this.problem = this.noLayout = null;
    this.scene.reset(this.setup?.object ?? null);
    this.layOut();
    this.refresh();
    this.listeners.forEach((fn) => fn());
  }

  /** Starts the search for spots once the user is in Pick & place. */
  private layOut(): void {
    const t = this.setup, s = this.studio.session;
    if (!t || !s || this.laidOut || this.cancelLayout || acting(this.studio.store.state) !== 'task') return;
    this.cancelLayout = layoutJob(t, (p) => this.clear(p, t), () => this.studio.session === s, (found) => this.settle(found));
    this.listeners.forEach((fn) => fn());
  }

  private settle(arranged: Arranged): void {
    this.cancelLayout = null;
    this.laidOut = true;
    const t = (this.setup = arranged.setup);
    let reset = this.fresh;
    this.fresh = false;
    // Start from a real part on the bench when one is in reach.
    const parts = this.parts();
    const real = arranged.spots && parts.length ? partPick(t, arranged.spots, parts.map(baseOf)) : null;
    if (real && arranged.spots) {
      arranged.spots[0] = real.pick;
      t.object = real.object;
      this.scene.showPart(parts[real.index]);
      reset = true;
    }
    this.scene.setObject(t.object);
    const { task } = this.studio.store.state;
    this.plan();
    // Spots kept from a robot that worked at another height would hang in the air or sink into the floor.
    const stale = !task.pick || !task.place || task.z === undefined || Math.abs(task.z - t.surfaceZ) > 1e-9;
    this.noLayout = !arranged.spots
      ? `No floor or stand height gives this arm a clear grasp from above on the ${t.object.label.toLowerCase()}; click the floor to try a spot`
      : null;
    if (!this.clip || stale || reset) {
      const spots = arranged.spots;
      this.studio.store.set({ task: { ...task, pick: spots?.[0] ?? null, place: spots?.[1] ?? null, z: t.surfaceZ } });
      // Now, not after the debounce: the panel would flash "Place both spots" as a fault.
      this.plan();
    }
    // Beside a base the spots lie further out than the camera, fitted to the robot, may show.
    const room = 0.15 * t.radius, around = ([x, y, z]: Vec3): Vec3[] => [[x - room, y - room, z], [x + room, y + room, z]];
    if (t.mount && arranged.spots) this.studio.viewport.keepPlacedInView(arranged.spots.flatMap(around));
    this.refresh();
    setTimeout(() => this.refresh(), 0);
  }

  /** The setting's loose parts. Goods on the stage the user built go their own way, so there it brings a part of its own. */
  private parts(): Prop[] {
    return this.studio.viewport.site.visible ? [] : this.studio.viewport.props().all();
  }

  /** Nothing of the setting (a tote, an instrument, a blank) stands where the object would. */
  private clear(p: Vec3, t: TaskSetup): boolean {
    const r = 0.6 * Math.hypot(t.object.size[0], t.object.size[1]), top = p[2] + t.object.size[2];
    const { viewport } = this.studio;
    return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => viewport.supportBelow(p[0] + dx, p[1] + dy, top) <= p[2] + 0.002 * t.radius);
  }

  /** A new setting that buries a spot gets fresh, clear ones; spots it leaves clear stay where the user put them. */
  private reseat(): void {
    const t = this.setup, { pick, place } = this.studio.store.state.task;
    // A new setting with loose parts starts from one of them; otherwise only buried spots move.
    if (t && (this.parts().length || (pick && place && !(this.clear(pick, t) && this.clear(place, t))))) this.load(true);
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.plan(), 40);
  }

  private plan(): void {
    clearTimeout(this.timer);
    const t = this.laidOut ? this.setup : null;
    const { pick, place } = this.studio.store.state.task;
    const planned = t && pick && place ? planBetween(t, pick, place) : null;
    const result = planned && t?.expand && isClip(planned) ? wholeBody(planned, t.expand) : planned;
    [this.clip, this.problem] = result && isClip(result) ? [result, null] : [null, result];
    this.refresh();
    this.listeners.forEach((fn) => fn());
  }

  /** A spot dropped out of reach snaps back to the nearest reachable one. */
  private move(spot: Spot, p: Vec3, done: boolean): void {
    const { store } = this.studio;
    store.set({ task: { ...store.state.task, [spot]: p }, playing: false, time: 0 });
    if (!done) return;
    this.plan();
    const snap = this.problem?.where === spot ? this.scene.nearest(p) : null;
    if (snap) store.set({ task: { ...store.state.task, [spot]: snap } });
    if (store.state.mode === 'task') store.set({ playing: true });
  }

  private refresh(): void {
    const { store, session } = this.studio;
    if (session) this.rigs = session.rigs;
    this.scene.refresh(store.state, this.laidOut ? this.setup : null, this.clip, this.problem, this.rigs);
  }

  private sync(snap: Snapshot): void {
    const t = this.setup, clip = this.clip;
    if (acting(this.studio.store.state) !== 'task' || !t || !clip || snap.session !== this.studio.session) return;
    this.scene.play(t, clip, snap);
  }
}
