/** The robot in control: loads it, hands over from the one before, and has it go on from where it was. */
import { rodrigues } from '../../core/math/linear/mat3';
import { TOOL_MODES, isPendulum } from '../../core/robot/config/pendulum';
import { misplacedJoint } from '../../core/robot/joints/placement';
import { nameOf as thingName } from '../../core/site/building/parts/who';
import { state } from '../../physics/runtime/arrays';
import { scrapes } from '../collision/scenery';
import { PhysicsMode } from '../modes/physics/mode';
import { DEFAULT_DURATION, defaultPlan } from '../modes/trajectory/presets';
import { groundingOf, stanceOf } from '../robots/body';
import { jointLimits } from '../robots/focus';
import { type RobotSession, type Touch, pose } from '../robots/session';
import { raise } from '../robots/stand';
import { ORIGIN, stageBase } from '../stage/frame';
import type { RobotLoader, Status } from '../stage/loader';
import { nameOf } from '../stage/names';
import type { Bystanders } from '../stage/others/bystanders';
import type { Crew } from '../stage/others/crew';
import { acting, byHand } from '../stage/others/parked';
import { programOf } from '../stage/others/program';
import { entryOf, standOf } from '../stage/scene';
import type { LibraryEntry, RobotBase } from '../state/types';
import { pinLimbs } from './input/targets';
import type { Studio } from './studio';

/** What Build shows of a robot. */
const design = ({ spec }: LibraryEntry) => ({ draft: spec ?? null, draftError: spec ? misplacedJoint(spec) : null });

const drawnPose = ({ handle, qposAdr }: RobotSession) => qposAdr.map((a) => state(handle.data).qpos[a]);

export class Control {
  /** The robot in the holder: where it stands, its entry, and its simulation. */
  private held: { key: string; id: string; session: RobotSession; physics: PhysicsMode } | null = null;

  constructor(private readonly studio: Studio, private readonly loader: RobotLoader, private readonly bystanders: Bystanders, private readonly status: Status) {}

  /** The robot in control: the one in the holder, as long as the per-robot fields are its own. Null while another has yet to load. */
  get current() {
    const { held } = this, { activeKey, fieldsOf } = this.studio.store.state;
    return held?.key === activeKey && held.id === fieldsOf && this.loader.get(activeKey) === held.session ? held : null;
  }

  private get named(): LibraryEntry | undefined {
    const { state } = this.studio.store;
    return entryOf(state, { ...state.scene.find((r) => r.key === state.activeKey), entryId: state.activeId });
  }

  /** The robot in control goes on when it is picked again before another has loaded in its place; false when it isn't the one picked. */
  goOn(): boolean {
    const { store } = this.studio, key = store.state.activeKey, entry = this.named;
    if (!entry || !this.current || !this.loader.has(key, entry)) return false;
    this.loader.cancel(key);
    store.set(design(entry));
    return true;
  }

  /**
   * Drive the active placement's robot. `refit` starts it from its defaults (else from the restored fields), `frame`
   * fits the camera to it, and `switched` means it wasn't the one driven before. Resolves with the robot in control
   * then, or null when another was wanted meanwhile.
   */
  async activate(refit: boolean, frame = refit, switched = false): Promise<RobotSession | null> {
    const { studio } = this, { store, viewport, overlays, analysis } = studio;
    const key = store.state.activeKey, entry = this.named;
    if (!entry) return null;
    const keep = store.state.q;
    // The fields of the robot before it are no start for this one.
    refit ||= store.state.fieldsOf !== entry.id;
    this.loader.activeKey = key;
    store.set(design(entry));
    if (!this.current) {
      studio.bus.latest = null;
      this.held?.physics.release();
    }
    let session = this.loader.has(key, entry) ? this.loader.get(key) : null;
    if (session) this.loader.cancel(key);
    else {
      try {
        session = await this.loader.load(entry, this.status, key);
      } catch (e) {
        this.bystanders.failed(key, entry, (e as Error).message);
        return this.current?.session ?? null;
      }
    }
    if (!session) return null;
    // Another robot took over while this one loaded: it stands by instead.
    if (store.state.activeKey !== key) {
      studio.syncBystanders();
      return null;
    }
    studio.bus.latest = null;
    const limits = jointLimits(session);
    const n = limits.length;
    const q = !refit && keep.length === n ? keep.map((v, k) => Math.min(Math.max(v, limits[k][0]), limits[k][1])) : [...session.home];
    const focus = refit ? session.defaultFocus : Math.min(store.state.focus, session.limbs.length - 1);
    const left = this.swapIn(key, session);
    // It never left: a Build edit's timer, or the way back from a robot that hadn't loaded.
    const stayed = this.held?.session === session;
    const kept = stayed ? { time: store.state.time, clip: studio.motion.clip } : left?.session === session ? left : null;
    const went = refit ? null : kept;
    analysis.clearWorkspace();
    this.held?.physics.dispose();
    this.held = null;
    const physics = new PhysicsMode(session, () => store.state.focus, {
      newRun: () => overlays.trail.clear(),
      addRun: (path, score) => overlays.runs.add(path, score),
      clearRuns: () => overlays.runs.clear(),
      setBody: (pose) => viewport.setBodyPose(pose),
      pose: () => store.state.q,
      status: (pendulum) => store.set({ pendulum }),
    });
    studio.motion.load(session, q);
    const { motion } = store.state;
    if (went?.clip && motion.preset) studio.motion.adopt(session, motion.preset, motion.size, q, went.clip);
    const fresh = refit || store.state.waypoints[0]?.length !== n;
    // A preset's length doesn't suit the default path that replaces it.
    const duration = fresh && store.state.pace === 'distance' ? DEFAULT_DURATION : store.state.duration;
    this.held = { key, id: entry.id, session, physics };
    store.set({
      fieldsOf: entry.id, q, time: went?.time ?? 0, contact: null, sessionVersion: store.state.sessionVersion + 1,
      selectedStop: fresh ? null : store.state.selectedStop,
      ...(fresh ? defaultPlan(session, duration) : {}),
      ...(isPendulum(session.spec) && TOOL_MODES.includes(store.state.mode) ? { mode: 'pose' as const } : {}),
      focus, targets: refit ? [] : store.state.targets.slice(0, session.limbs.length), isolate: refit || switched ? null : store.state.isolate,
      section: refit || switched ? { axis: viewport.sectionAxis(), offset: 0 } : store.state.section,
    });
    analysis.refreshProfile();
    if (acting(store.state) === 'motion') studio.motion.ensure(session, motion.preset, motion.size, q);
    pose(session, q, store.state.explode, focus);
    this.bystanders.arrived(key);
    if (frame) viewport.fit();
    else viewport.refitStage();
    overlays.rebuild(session, viewport.radius());
    analysis.refreshStops();
    pinLimbs(store, studio.session, store.state, true);
    studio.syncBystanders();
    return session;
  }

  /**
   * Put `session` in the holder; the robot it replaces stands by at its placement, if it is still on the stage.
   * Returns how far `key` had got on its own.
   */
  private swapIn(key: string, session: RobotSession): ReturnType<Crew['leave']> {
    const { store, viewport, crew, motion } = this.studio;
    const outgoing = viewport.activeKey;
    const previous = outgoing !== key ? this.loader.get(outgoing) : null;
    viewport.removeBystander(key);
    const left = crew.leave(key), place = store.state.scene.find((r) => r.key === key);
    if (place) raise(session, standOf(place));
    viewport.setAssembly(session.assembly, groundingOf(session), stanceOf(session));
    viewport.activeKey = key;
    const placed = store.state.scene.find((r) => r.key === outgoing);
    if (previous) previous.neighbours = undefined;
    session.neighbours = (q, drive) => this.neighbours(q, drive);
    // Left before the one picked in its place has loaded, it stands there until then.
    const last = previous && this.held?.session === previous ? drawnPose(previous) : undefined;
    if (previous && placed) this.bystanders.standBy(placed, previous, store.state.time, motion, last);
    else if (outgoing !== key) this.loader.remove(outgoing);
    viewport.setAnchor(place?.base ?? ORIGIN);
    return left;
  }

  /** The pose the robot in control is left in: as drawn, unless it was set by hand, goes on by itself or has to go back to its place. */
  standing(): number[] | undefined {
    const { session, bus: { latest }, physics, pilot: { pose: driven }, store: { state }, motion } = this.studio;
    const away = physics?.body || driven.x || driven.y || driven.yaw;
    if (away || byHand(state.mode) === state.mode || !session || latest?.session !== session) return undefined;
    return programOf(session, state, motion) ? undefined : latest.q;
  }

  /** What the robot in control would touch of the others as they stand and of the stage that is built, itself `drive` from its placement. */
  private neighbours(q: number[], drive?: RobotBase): Touch[] {
    const { store, viewport, crew, check } = this.studio;
    const key = viewport.activeKey, session = this.loader.get(key);
    const me = session && check.placed([{ key, session, q, body: null, running: false }])[0];
    if (!me) return [];
    if (drive) {
      const { x, y, yaw } = stageBase(viewport.placement, drive);
      me.at = { R: rodrigues([0, 0, 1], yaw), p: [x, y, me.at.p[2]] };
    }
    const { site: { plant }, viewport: { site: { shelf, visible } } } = this.studio, things = visible ? shelf.things?.all() ?? [] : [];
    return [...check.meetings([me, ...check.placed(crew.poses())]).filter((m) => m.a === key || m.b === key).map((m) => {
      const { a, b } = m.contact, [mine, theirs, robot] = m.a === key ? [a, b, m.b] : [b, a, m.a];
      return { a: mine, b: `${nameOf(store.state, robot)} · ${theirs}`, robot, dist: m.dist };
    }), ...scrapes([{ ...me, key: '' }], things).map(({ part, id }) => ({ a: part, b: store.state.scene.some((r) => r.key === id) ? 'stand' : thingName(plant.layout, id), robot: id, dist: -Infinity }))];
  }
}
