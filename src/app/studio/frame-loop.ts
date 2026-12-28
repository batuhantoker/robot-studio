/** Each frame: move the stage on by one clock, pose the robot in control and the crew, compute live analysis, publish. */
import { dexterity } from '../../core/analysis/dexterity/report';
import { gravityLoad } from '../../core/analysis/statics/gravity';
import { limbQ } from '../../core/chain/limbs/types';
import type { Transform } from '../../core/math/linear/transform';
import type { MotionClip } from '../../core/motion/types';
import type { TaskClip } from '../../core/task/types';
import type { OverlaySet } from '../../scene/overlays';
import { stageGuard } from '../collision/playback';
import type { Placed, StageCheck } from '../collision/stage';
import type { IkMode } from '../modes/ik';
import type { PhysicsMode } from '../modes/physics/mode';
import { lap, planOf, player } from '../modes/trajectory/playback';
import { bodyFor } from '../robots/body';
import { focusLimb, jointLimits } from '../robots/focus';
import { type RobotSession, type Touch, attainable, mujocoBias, pose } from '../robots/session';
import { MAX_STEP, ahead, halted, paced, runs } from '../site/pace';
import type { Crew } from '../stage/others/crew';
import { acting, byHand, goesOn } from '../stage/others/parked';
import type { LiveBus } from '../state/live/bus';
import type { Store } from '../state/store';
import type { Mode, StudioState } from '../state/types';
import { updateIndicators } from './indicators';

export interface LoopDeps {
  store: Store<StudioState>;
  bus: LiveBus;
  overlays: OverlaySet;
  session: () => RobotSession | null;
  physics: () => PhysicsMode | null;
  ik: IkMode;
  motion: () => MotionClip | null;
  /** Whether that clip handles an object, which is there only in Motion. */
  prop?: () => boolean;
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
  /** What a robot runs into of the things on the stage. */
  meets?: (robot: Placed) => Touch[];
  /** The stage that is built goes on, in a frame of `wall` seconds in which robots made `made`. */
  goesOn: (wall: number, made: number) => void;
}

/** Seconds the first frame after a robot was loaded or switched may count for, so nobody leaps by the time that took. */
const FIRST_STEP = 1 / 60;

interface Lead {
  /** The robot in control at a fraction of this frame's step, and its own time then. */
  at(u: number): { q: number[]; time: number };
  /** Its pose is MuJoCo's own state, shown as is; every other source is held to what the robot can take. */
  simulating: boolean;
  /** It is on its way through a path or a motion; else it holds a pose. */
  goes: boolean;
}

/** `step` is how much time this frame covers, `dt` how much of it plays: 0 while paused. */
function leadOf(d: LoopDeps, s: RobotSession, st: StudioState, step: number, dt: number): Lead {
  const plays = (q: (t: number) => number[], rate: number, wrap: (t: number) => number): Lead => ({
    at: (u) => {
      const time = wrap(st.time + u * dt * rate);
      return { q: attainable(s, q(time)), time };
    },
    simulating: false,
    goes: true,
  });
  const holds = (q: number[]): Lead => ({ at: () => ({ q: attainable(s, q), time: st.time }), simulating: false, goes: false });
  const { crew, crew: { clock } } = d, job = crew.works(st.activeKey, 0);
  // Once the stage has gone on this is where its work has it.
  if (job) return { at: (u) => ({ q: attainable(s, crew.works(st.activeKey, clock + u * dt - crew.clock) ?? job), time: st.time }), simulating: false, goes: true };
  const mode = acting(st);
  if (mode === 'trajectory' && st.waypoints[0]?.length === s.joints.length) {
    const play = player(jointLimits(s), planOf(st)), end = st.duration;
    // A path made shorter than the time shown leaves the robot at its end.
    return plays((t) => play(t).q, 1, (t) => (st.rendering || !dt ? Math.min(t, end) : lap(t, end)));
  }
  if (mode === 'motion') {
    const clip = d.motion();
    if (clip && !(st.mode === 'stage' && d.prop?.())) return plays((t) => clip.at(t), st.motion.speed, (t) => t);
  } else if (mode === 'task') {
    const clip = d.task();
    if (clip) return plays((t) => clip.at(t).q, st.motion.speed, (t) => (dt ? t % clip.period : t));
  } else if (mode === 'pilot') {
    return holds(d.pilot(s, step) ?? st.q);
  } else if (mode === 'physics') {
    const physics = d.physics(), sim = physics?.sim;
    if (sim) {
      const q = st.playing ? physics.advance(step, planOf(st)) ?? st.q : sim.q(), time = sim.time % st.duration;
      return { at: () => ({ q, time }), simulating: true, goes: true };
    }
  } else if (mode === 'ik') {
    const replay = d.ik.next(s);
    if (replay?.done) d.store.set({ q: replay.q, contact: d.ik.blocked });
    if (replay) return holds(replay.q);
  }
  return holds(st.q);
}

/** Entering the stage builder, a robot goes on with its path or its motion until its joints are set by hand; any other holds the pose it has. */
function carryOn(d: LoopDeps): void {
  const { store } = d;
  let before = store.state.mode;
  store.on(['mode'], (st) => {
    const from = before, s = d.session(), drawn = d.bus.latest;
    before = st.mode;
    if (st.mode !== 'stage') return store.set({ doing: undefined });
    // The tour and the guide say it along with the mode they put back.
    if (st.doing !== undefined) return;
    // It goes back to its job, from where it is seen.
    if (st.duty) return store.set({ doing: null });
    const doing = goesOn({ q: st.q, mode: from });
    if (doing && (!s || leadOf(d, s, { ...st, doing }, 0, 0).goes)) return store.set({ doing });
    // Pilot has said by now where it leaves a robot; one that the simulation has moved goes back to its place, posed as before.
    const stays = s && drawn?.session === s && from !== byHand(from) && from !== 'pilot' && !d.physics()?.body;
    store.set({ doing: null, ...(stays ? { q: attainable(s, drawn.q) } : {}) });
  });
  store.on(['q'], (st, changed) => {
    if (st.mode === 'stage' && st.doing && !changed.has('activeKey') && !changed.has('sessionVersion')) store.set({ doing: null });
  });
}

export function frameLoop(d: LoopDeps): (wall: number) => void {
  const { store, crew } = d;
  const guard = stageGuard(d.check, d.name, d.meets);
  carryOn(d);
  let carrying = false;
  /** The robot in control and its time as the last frame left them. */
  let was: { session: RobotSession; mode: Mode; time: number; clock: number } | null = null;
  return (wall) => {
    const s = d.session();
    // Everyone waits for a robot that loads; before the first one there is nobody to wait.
    if (!s || store.state.q.length !== s.joints.length) return d.goesOn(wall, was ? 0 : paced(store.state, Math.min(wall, MAX_STEP)));
    // The others follow the scrubber, so a stop on the path shows where they are by then.
    const { mode, time: shown } = store.state, playing = runs(store.state);
    if (!playing && mode === 'trajectory' && was?.session === s && was.mode === mode && was.clock === crew.clock) crew.clock += shown - was.time;
    const step = Math.min(wall, was?.session === s ? MAX_STEP : FIRST_STEP), dt = paced(store.state, step);
    const lead = leadOf(d, s, store.state, step, dt), { simulating } = lead;
    const st = store.state, does = acting(st), building = st.mode === 'stage';
    const clip = does === 'motion' && lead.goes ? d.motion() : null;
    const running = does === 'trajectory' || does === 'motion' || does === 'task';
    const stage = (u: number) => {
      const { q, time } = lead.at(u);
      return d.check.placed([{ key: st.activeKey, session: s, q, body: simulating ? d.physics()!.body : clip?.body?.(time) ?? null, running, simulated: simulating }, ...crew.poses(crew.clock + u * dt)]);
    };
    const far = building ? ahead(d.check, stage, dt) : 1;
    const halt = guard((u) => stage(u * far), dt * far, playing ? `${st.sessionVersion}|${does}|${crew.version}` : null);
    const part = halt.u * far;
    crew.clock += part * dt;
    d.goesOn(wall, part * dt);
    crew.draw();
    const { q, time } = lead.at(part);
    store.set({
      touching: halt.touching,
      stopped: playing || !halt.still ? halt.stop : st.stopped,
      ...(simulating ? {} : { time }),
      ...(building ? { playing, doing: lead.goes ? st.doing : null } : {}),
      ...(halt.stop ? halted(st) : {}),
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
    const sim = does === 'physics' ? d.physics()?.last ?? null : null;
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
    if (does === 'physics' && st.playing) d.overlays.trail.push(posed.frames.tip.p);
    updateIndicators(s.assembly.indicators, snap.torque, s.torqueLimits);
    d.bus.publish(snap);
  };
}
