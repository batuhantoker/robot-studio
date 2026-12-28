/** The studio: builds its parts, wires them to the store, and is what the panels and the tools talk to. */
import type { TrajectoryPreset } from '../../core/trajectory/presets/build';
import { OverlaySet } from '../../scene/overlays';
import { Viewport } from '../../scene/viewport/viewport';
import type { Raw } from '../../ui/builder/edit';
import { StageCheck } from '../collision/stage';
import type { Catalog } from '../library/catalog';
import { Builds } from '../library/edit/builds';
import { Drafts } from '../library/edit/drafts';
import { watchReach } from '../library/edit/reach';
import { IkMode } from '../modes/ik';
import { GraspController } from '../modes/motion/grasp/controller';
import { MotionPlayer } from '../modes/motion/player';
import { RubikController } from '../modes/motion/rubik/controller';
import type { PhysicsMode } from '../modes/physics/mode';
import { PilotController } from '../modes/pilot/controller';
import { TaskController } from '../modes/task/controller';
import { loadPreset, presetsFor } from '../modes/trajectory/presets';
import { bindStopDrag } from '../modes/trajectory/stop-drag';
import type { RobotSession } from '../robots/session';
import { SiteController } from '../site/controller';
import { Editing } from '../site/edit/editing';
import { bindSitePointer } from '../site/edit/pointer';
import { drawnRobots } from '../site/robots';
import { Shift } from '../site/work/shift';
import { relativeBase } from '../stage/frame';
import { MAX_ROBOTS, RobotLoader, type Status } from '../stage/loader';
import { nameOf } from '../stage/names';
import { Bystanders } from '../stage/others/bystanders';
import { Crew } from '../stage/others/crew';
import { addToScene, nextKey, switchTo } from '../stage/scene';
import { LiveBus } from '../state/live/bus';
import type { Store } from '../state/store';
import type { RobotBase, StudioState } from '../state/types';
import { StudioAnalysis } from './analysis';
import { Control } from './control';
import { frameLoop } from './frame-loop';
import { keepStopsInView } from './framing';
import { bindLimbDrag } from './input/limb-drag';
import { withTarget } from './input/targets';
import { bindPicking } from './input/viewport';
import { TrajectoryRecorder } from './render/recorder';
import { wireTeardownHud } from './tour/wire';
import { wireStore } from './wiring';

export class Studio {
  readonly bus = new LiveBus();
  readonly viewport: Viewport;
  readonly overlays: OverlaySet;
  readonly ik = new IkMode();
  readonly motion = new MotionPlayer();
  readonly analysis: StudioAnalysis;
  readonly task: TaskController;
  readonly pilot: PilotController;
  readonly rubik: RubikController;
  /** The stage the user builds. */
  readonly site: SiteController;
  readonly editing: Editing;
  readonly recorder: TrajectoryRecorder;
  /** The robots that aren't in control. */
  readonly crew: Crew;
  readonly check: StageCheck;
  readonly builds: Builds;
  private readonly loader: RobotLoader;
  private readonly bystanders: Bystanders;
  private readonly control: Control;
  private readonly drafts: Drafts;

  constructor(host: HTMLElement, readonly store: Store<StudioState>, catalog: () => Catalog | null, status: Status) {
    this.viewport = new Viewport(host);
    this.overlays = new OverlaySet(this.viewport.stage, (point) => store.set({ targets: withTarget(store.state.targets, store.state.focus, point) }));
    this.viewport.overlay.add(this.overlays.group);
    this.loader = new RobotLoader(catalog);
    this.loader.activeKey = store.state.activeKey;
    this.viewport.activeKey = store.state.activeKey;
    this.crew = new Crew((key, body) => this.viewport.settleBystander(key, body));
    this.check = new StageCheck((key) => this.viewport.placeOf(key), (unchecked) => store.set({ unchecked }));
    this.bystanders = new Bystanders(store, this.viewport, this.loader, this.crew, this.motion.extras, status);
    this.control = new Control(this, this.loader, this.bystanders, status);
    this.drafts = new Drafts(store, () => this.session, (resized) => void this.activate(false, resized));
    this.builds = new Builds(store, (afresh) => void this.activate(afresh));
    this.analysis = new StudioAnalysis(this);
    this.task = new TaskController(this);
    this.pilot = new PilotController(this);
    this.rubik = new RubikController(this);
    this.site = new SiteController(store, this.viewport.site, drawnRobots(this));
    new GraspController(this);
    this.recorder = new TrajectoryRecorder(this);
    const shift = new Shift(this);
    this.crew.works = (key, ahead) => shift.at(key, ahead);
    this.crew.onChange(() => this.site.mark());
    const tick = frameLoop({
      store, bus: this.bus, overlays: this.overlays, ik: this.ik,
      session: () => this.session, physics: () => this.physics, motion: () => this.motion.clip, task: () => this.task.clip,
      prop: () => !!this.motion.presets.find((p) => p.id === store.state.motion.preset)?.prop,
      body: (pose) => this.viewport.setBodyPose(pose),
      pilot: (s, dt) => this.pilot.step(s, dt),
      focusJoint: () => this.analysis.focusJoint(),
      crew: this.crew, check: this.check, name: (key) => nameOf(store.state, key),
      goesOn: (dt, made) => this.site.goesOn(dt, made),
    });
    const hud = wireTeardownHud(this, host);
    this.viewport.onFrame((dt) => {
      shift.begins();
      tick(dt);
      shift.draws();
      hud(dt);
      this.physics?.tick(dt);
      this.site.draw(dt);
    });
    wireStore(this);
    watchReach(store, () => this.session);
    bindPicking(host, this.viewport, store);
    this.editing = new Editing(this);
    bindSitePointer(this, this.editing);
    bindStopDrag(this.viewport, this.overlays, store, () => this.analysis.stopTips(), (i, p) => this.analysis.moveStop(i, p, 40));
    bindLimbDrag(this.viewport, this.overlays, store, (limb, p) => {
      const s = store.state;
      if (s.mode === 'ik') store.set({ targets: withTarget(s.targets, limb, p) });
      else if (s.selectedStop !== null) this.analysis.moveStop(s.selectedStop, p, 40);
    });
  }

  /** The robot in control; null while it loads, though the one before it still stands there. */
  get session(): RobotSession | null {
    return this.control.current?.session ?? null;
  }

  get physics(): PhysicsMode | null {
    return this.control.current?.physics ?? null;
  }

  trajectoryPresets(): TrajectoryPreset[] {
    const s = this.session;
    return s ? presetsFor(s, this.store.state.focus) : [];
  }

  /** Load a trajectory preset and frame it; returns a note for the user, if any. */
  loadTrajectoryPreset(id: string): string | null {
    const s = this.session;
    if (!s) return null;
    const note = loadPreset(this.store, s, id);
    keepStopsInView(this);
    return note;
  }

  /** Drive the active placement's robot; `Control.activate` says what the arguments do. */
  activate(refit: boolean, frame = refit, switched = false): Promise<RobotSession | null> {
    return this.control.activate(refit, frame, switched);
  }

  /** Keep the robot in control when it is the one picked again; false when it isn't. */
  goOn(): boolean {
    return this.control.goOn();
  }

  /** Whether a robot of the stage is on its way. */
  loads(key: string): boolean {
    return this.loader.opens(key);
  }

  /** Drive another robot on the stage. */
  take(key: string): void {
    switchTo(this.store, key, this.control.standing());
  }

  /** Bring the robots that aren't driven in line with the scene: load, stand, move and remove them. */
  syncBystanders(): void {
    this.bystanders.syncBystanders();
    this.site.mark();
  }

  /** Move a robot live while it is dragged; the scene's setBase saves it. */
  previewBase(key: string, base: RobotBase): void {
    if (key === this.viewport.activeKey) this.viewport.previewActive(relativeBase(this.viewport.placement, base));
    else this.viewport.placeBystander(key, base);
  }

  /** Everyone on the stage from the beginning. */
  restartStage(): void {
    this.crew.restart();
    this.store.set({ time: 0, contact: null, selectedStop: null });
  }

  /** Put another robot on the stage and drive it; returns why not, if it can't. */
  addRobot(entryId: string): string | null {
    if (this.store.state.scene.length >= MAX_ROBOTS) return `The stage holds up to ${MAX_ROBOTS} robots.`;
    const why = this.loader.roomForAnother();
    if (why) return why;
    // The robot may be loaded, and placed, before addToScene returns.
    this.bystanders.expect(nextKey(this.store.state.scene));
    addToScene(this.store, entryId, this.control.standing());
    return null;
  }

  /** Validate a builder edit; presets fork into "My robots" on their first change. */
  commitDraft(raw: Raw): void {
    this.drafts.commitDraft(raw);
  }
}
