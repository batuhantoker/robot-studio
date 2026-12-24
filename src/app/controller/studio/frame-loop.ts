/** Each frame: move the stage on by one clock, pose the robot in control and the crew, compute live analysis, publish. */
import { dexterity } from '../../../core/analysis/dexterity/report';
import { gravityLoad } from '../../../core/analysis/statics/gravity';
import { limbQ } from '../../../core/chain/limbs/types';
import type { OverlaySet } from '../../../scene/overlays';
import type { LiveBus } from '../../live/bus';
import { bodyFor } from '../../robots/body';
import { focusLimb, jointLimits } from '../../robots/focus';
import { type RobotSession, attainable, mujocoBias, pose } from '../../robots/session';
import type { Store } from '../../state/store';
import type { Mode, StudioState } from '../../state/types';
import { stageGuard } from '../../collision/playback';
import type { StageCheck } from '../../collision/stage';
import type { Crew } from '../stage/crew';
import { updateIndicators } from './indicators';
import type { Transform } from '../../../core/math/linear/transform';
import type { MotionClip } from '../../../core/motion/types';
import type { TaskClip } from '../../../core/task/types';
import type { IkMode } from '../modes/ik';
import type { PhysicsMode } from '../modes/physics/mode';
import { lap, planOf, player } from '../modes/trajectory';

export interface LoopDeps {
  store: Store<StudioState>;
  bus: LiveBus;
  overlays: OverlaySet;
  session: () => RobotSession | null;
  physics: () => PhysicsMode | null;
  ik: IkMode;
  motion: () => MotionClip | null;
  /** Hold the robot's frame on the stage for a clip that carries the body; null lets it settle again. */
  body: (pose: Transform | null) => void;
  task: () => TaskClip | null;
  /** Pilot's pose for this frame, null until it has a rig for this robot. */
  pilot: (s: RobotSession, dt: number) => number[] | null;
  focusJoint: () => number;
  /** The other robots, what touches on the stage, and what each robot is called there. */
  crew: Crew;
  check: StageCheck;
  name: (key: string) => string;
}

/** Seconds one frame may move a robot by: a tab left in the background goes on from where it was. */
const MAX_STEP = 0.25;
/** The same for the first frame after a robot was loaded or switched, so nobody leaps by the time that took. */
const FIRST_STEP = 1 / 60;

interface Lead {
  /** The robot in control at a fraction of this frame's step, and its own time then. */
  at(u: number): { q: number[]; time: number };
  /** Its pose is MuJoCo's own state, shown as is; every other source is held to what the robot can take. */
  simulating: boolean;
}

/** `step` is how much time this frame covers, `dt` how much of it plays: 0 while paused. */
function leadOf(d: LoopDeps, s: RobotSession, st: StudioState, step: number, dt: number): Lead {
  const plays = (q: (t: number) => number[], rate: number, wrap: (t: number) => number): Lead => ({
    at: (u) => {
      const time = wrap(st.time + u * dt * rate);
      return { q: attainable(s, q(time)), time };
    },
    simulating: false,
  });
  const holds = (q: number[]): Lead => ({ at: () => ({ q: attainable(s, q), time: st.time }), simulating: false });
  if (st.mode === 'trajectory' && st.waypoints[0]?.length === s.joints.length) {
    const play = player(jointLimits(s), planOf(st)), end = st.duration;
    // A path made shorter than the time shown leaves the robot at its end.
    return plays((t) => play(t).q, 1, (t) => (st.rendering || !dt ? Math.min(t, end) : lap(t, end)));
  }
  if (st.mode === 'motion') {
    const clip = d.motion();
    if (clip) return plays((t) => clip.at(t), st.motion.speed, (t) => t);
  } else if (st.mode === 'task') {
    const clip = d.task();
    if (clip) return plays((t) => clip.at(t).q, st.motion.speed, (t) => (dt ? t % clip.period : t));
  } else if (st.mode === 'pilot') {
    return holds(d.pilot(s, step) ?? st.q);
  } else if (st.mode === 'physics') {
    const physics = d.physics(), sim = physics?.sim;
    if (sim) {
      const q = st.playing ? physics.advance(step, planOf(st)) ?? st.q : sim.q(), time = sim.time % st.duration;
      return { at: () => ({ q, time }), simulating: true };
    }
  } else if (st.mode === 'ik') {
    const replay = d.ik.next(s);
    if (replay?.done) d.store.set({ q: replay.q, contact: d.ik.blocked });
    if (replay) return holds(replay.q);
  }
  return holds(st.q);
}

export function frameLoop(d: LoopDeps): (wall: number) => void {
  const { store, crew } = d;
  const guard = stageGuard(d.check, d.name);
  let carrying = false;
  /** The robot in control and its time as the last frame left them. */
  let was: { session: RobotSession; mode: Mode; time: number; clock: number } | null = null;
  return (wall) => {
    const s = d.session();
    if (!s || store.state.q.length !== s.joints.length) return;
    // The others follow the scrubber, so a stop on the path shows where they are by then.
    const { mode, playing, time: shown } = store.state;
    if (!playing && mode === 'trajectory' && was?.session === s && was.mode === mode && was.clock === crew.clock) crew.clock += shown - was.time;
    const step = Math.min(wall, was?.session === s ? MAX_STEP : FIRST_STEP), dt = playing ? step : 0;
    const lead = leadOf(d, s, store.state, step, dt), { simulating } = lead;
    const st = store.state;
    const clip = st.mode === 'motion' ? d.motion() : null;
    const running = st.mode === 'trajectory' || st.mode === 'motion' || st.mode === 'task';
    const stage = (u: number) => {
      const { q, time } = lead.at(u);
      return d.check.placed([{ key: st.activeKey, session: s, q, body: simulating ? d.physics()!.body : clip?.body?.(time) ?? null, running, simulated: simulating }, ...crew.poses(crew.clock + u * dt)]);
    };
    const halt = guard(stage, dt, playing ? `${st.sessionVersion}|${st.mode}|${crew.version}` : null);
    const { q, time } = lead.at(halt.u);
    crew.clock += halt.u * dt;
    crew.draw();
    store.set({
      touching: halt.touching,
      stopped: playing || !halt.still ? halt.stop : st.stopped,
      ...(simulating ? {} : { time }),
      ...(halt.stop ? { playing: false } : {}),
    });
    was = { session: s, mode: st.mode, time: simulating ? st.time : time, clock: crew.clock };
    d.overlays.fan.show(clip?.fan ?? null, time);
    const carried = clip?.body?.(time) ?? null;
    if (carried || carrying) d.body(carried);
    carrying = !!carried;
    const posed = pose(s, q, st.explode, st.focus, !simulating);
    const limb = focusLimb(s, st.focus);
    const parts = s.limbs.length > 1 ? bodyFor(s).partOf : [];
    const limbs = s.limbs.map((l, i) => {
      const report = dexterity(l.chain, limbQ(l, q));
      // A wheel, rotor or control surface has no workspace to condition; its rank-1 Jacobian is not a singularity worth flagging.
      if (!l.chain.joints.length || parts[i]?.kind === 'wheel' || (s.category === 'aerial' && l.chain.joints.length === 1)) report.nearSingular = false;
      return report;
    });
    const sim = st.mode === 'physics' ? d.physics()?.last ?? null : null;
    const bias = mujocoBias(s);
    const snap = {
      session: s, q, focus: st.focus, posed, time, sim,
      gravity: gravityLoad(limb.chain, limbQ(limb, q)),
      bias,
      // A clip that lets go has no motor acting on it, whatever the bias says would hold it.
      torque: sim?.applied ?? (clip?.fan ? bias.map(() => 0) : bias),
      qd: simulating ? d.physics()!.sim!.rates() : clip?.qd?.(time),
      dexterity: limbs[s.limbs.indexOf(limb)],
      limbs,
    };
    d.overlays.update(snap, st.overlays, d.focusJoint(), st.mode);
    if (st.mode === 'physics' && st.playing) d.overlays.trail.push(posed.frames.tip.p);
    updateIndicators(s.assembly.indicators, snap.torque, s.torqueLimits);
    d.bus.publish(snap);
  };
}
