/** The robot in control: loads it, hands over from the one before, and has it go on from where it was. */
import { rodrigues } from '../../../core/math/linear/mat3';
import { TOOL_MODES, isPendulum } from '../../../core/robot/config/pendulum';
import { misplacedJoint } from '../../../core/robot/joints/placement';
import { groundingOf, stanceOf } from '../../robots/body';
import { jointLimits } from '../../robots/focus';
import { type RobotSession, type Touch, pose } from '../../robots/session';
import { ORIGIN, stageBase } from '../../scene/frame';
import { nameOf } from '../../scene/names';
import type { RobotBase } from '../../state/types';
import { pinLimbs } from '../input/targets';
import { PhysicsMode } from '../modes/physics/mode';
import type { Bystanders } from '../stage/bystanders';
import type { Crew } from '../stage/crew';
import type { RobotLoader } from '../stage/loader';
import { programOf } from '../stage/program';
import { switchTo } from '../stage/scene';
import { DEFAULT_DURATION, defaultPlan } from '../trajectory/presets';
import type { Studio } from './studio';

export class Control {
  constructor(private readonly studio: Studio, private readonly loader: RobotLoader, private readonly bystanders: Bystanders, private readonly status: (s: string | null) => void) {}

  /**
   * Drive the active placement's robot. `refit` starts it from its defaults (else from the restored fields), `frame`
   * fits the camera to it, and `switched` means it wasn't the one driven before.
   */
  async activate(refit: boolean, frame = refit, switched = false): Promise<void> {
    const { studio } = this, { store, viewport, overlays, analysis } = studio;
    const key = store.state.activeKey;
    const entry = store.state.library.find((e) => e.id === store.state.activeId);
    if (!entry) return;
    const keep = store.state.q;
    // It never left: a Build edit's timer, or the way back from a robot that hadn't loaded.
    const stayed = viewport.activeKey === key && this.loader.has(key, entry);
    this.loader.activeKey = key;
    let session = this.loader.has(key, entry) ? this.loader.get(key) : null;
    if (!session) {
      try {
        session = await this.loader.load(entry, this.status, key);
      } catch (e) {
        this.bystanders.failed(key, entry);
        // The robot driven so far is still in place.
        if (store.state.activeKey === key) switchTo(store, viewport.activeKey);
        store.set({ draftError: (e as Error).message });
        return;
      }
    }
    if (!session) return;
    // Another robot took over while this one loaded: it stands by instead.
    if (store.state.activeKey !== key) return studio.syncBystanders();
    studio.bus.latest = null;
    const limits = jointLimits(session);
    const n = limits.length;
    const q = !refit && keep.length === n ? keep.map((v, k) => Math.min(Math.max(v, limits[k][0]), limits[k][1])) : [...session.home];
    const focus = refit ? session.defaultFocus : Math.min(store.state.focus, session.limbs.length - 1);
    const left = this.swapIn(key, session);
    const kept = stayed ? { time: store.state.time, clip: studio.motion.clip } : left?.session === session ? left : null;
    const went = refit ? null : kept;
    analysis.clearWorkspace();
    studio.physics?.dispose();
    studio.physics = new PhysicsMode(session, () => store.state.focus, {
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
    store.set({
      q, draft: entry.spec ?? null, draftError: entry.spec ? misplacedJoint(entry.spec) : null, time: went?.time ?? 0, contact: null, sessionVersion: store.state.sessionVersion + 1,
      selectedStop: fresh ? null : store.state.selectedStop,
      ...(fresh ? defaultPlan(session, duration) : {}),
      ...(isPendulum(session.spec) && TOOL_MODES.includes(store.state.mode) ? { mode: 'pose' as const } : {}),
      focus, targets: refit ? [] : store.state.targets.slice(0, session.limbs.length), isolate: refit || switched ? null : store.state.isolate,
      section: refit || switched ? { axis: viewport.sectionAxis(), offset: 0 } : store.state.section,
    });
    analysis.refreshProfile();
    if (store.state.mode === 'motion') studio.motion.ensure(session, motion.preset, motion.size, q);
    pose(session, q, store.state.explode, focus);
    this.bystanders.arrived(key);
    if (frame) viewport.fit();
    else viewport.refitStage();
    overlays.rebuild(session, viewport.radius());
    analysis.refreshStops();
    pinLimbs(store, studio.session, store.state, true);
    studio.syncBystanders();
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
    const left = crew.leave(key);
    viewport.setAssembly(session.assembly, groundingOf(session), stanceOf(session));
    viewport.activeKey = key;
    const placed = store.state.scene.find((r) => r.key === outgoing);
    if (previous) previous.neighbours = undefined;
    session.neighbours = (q, drive) => this.neighbours(q, drive);
    if (previous && placed) this.bystanders.standBy(placed, previous, store.state.time, motion);
    else if (outgoing !== key) this.loader.remove(outgoing);
    viewport.setAnchor(store.state.scene.find((r) => r.key === key)?.base ?? ORIGIN);
    return left;
  }

  /** The pose the robot in control is left in: as drawn, unless it was set by hand, goes on by itself or has to go back to its place. */
  standing(): number[] | undefined {
    const { session, bus: { latest }, physics, pilot: { pose: driven }, store: { state }, motion } = this.studio;
    const away = physics?.body || driven.x || driven.y || driven.yaw;
    if (away || state.mode === 'pose' || state.mode === 'workspace' || !session || latest?.session !== session) return undefined;
    return programOf(session, state, motion) ? undefined : latest.q;
  }

  /** What the robot in control would touch of the others as they stand, itself `drive` from its placement. */
  private neighbours(q: number[], drive?: RobotBase): Touch[] {
    const { store, viewport, crew, check } = this.studio;
    const key = viewport.activeKey, session = this.loader.get(key);
    const me = session && check.placed([{ key, session, q, body: null, running: false }])[0];
    if (!me) return [];
    if (drive) {
      const { x, y, yaw } = stageBase(viewport.placement, drive);
      me.at = { R: rodrigues([0, 0, 1], yaw), p: [x, y, me.at.p[2]] };
    }
    return check.meetings([me, ...check.placed(crew.poses())]).filter((m) => m.a === key || m.b === key).map((m) => {
      const { a, b } = m.contact, [mine, theirs, robot] = m.a === key ? [a, b, m.b] : [b, a, m.a];
      return { a: mine, b: `${nameOf(store.state, robot)} · ${theirs}`, robot };
    });
  }
}
