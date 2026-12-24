/** Live MuJoCo tracking, one scored run after another, for any robot: on its stand, or on a floor it can fall over on. */
import type { RunStats } from '../../../../core/control/score';
import type { Transform } from '../../../../core/math/linear/transform';
import type { Plan } from '../../../../core/trajectory/plan';
import { standRig } from '../../../../physics/control/rig';
import { sampleReference } from '../../../../physics/control/rollout';
import type { TrackingSim } from '../../../../physics/control/tracking';
import type { SimReadout } from '../../../live/bus';
import type { RobotSession } from '../../../robots/session';
import type { PendulumMotors, PendulumTask } from '../../../state/types';
import type { ControlLab } from '../../learn/lab';
import type { Method } from '../../learn/run';
import { Benches } from './benches';
import { type PhysicsHistory, RunLog } from './log';
import { PendulumDrive, pendulumFor } from './pendulum-drive';
import { PracticeReplay } from './replay';
import { TrackedRuns } from './runs';
import type { PhysicsStage } from './stage';

/** A learner's share of each frame, so it practises as fast as the machine allows and no faster. */
const LEARN_SHARE = 0.55;
const LEARN_MAX = 40;
/** A balance lesson runs past the scored test, or the network learns to last exactly that long. */
const BALANCE_SECONDS = 8;

export class PhysicsMode {
  readonly reason: string | null = null;
  private readonly log = new RunLog();
  private readonly benches: Benches;
  private readonly replay: PracticeReplay;
  private readonly runs: TrackedRuns;
  /** A double pendulum's own tasks; null on anything else. */
  private readonly pendulum: PendulumDrive | null = null;

  constructor(readonly session: RobotSession, focus: () => number, private readonly stage: PhysicsStage) {
    this.benches = new Benches(session, focus, stage, {
      onGains: (restart) => this.runs.gainsChanged(restart),
      onPractice: (frames, stats) => this.replay.practised(frames, stats, this.onFloor),
      reference: () => this.runs.reference,
    });
    this.replay = new PracticeReplay(session, focus, stage, this.log);
    this.runs = new TrackedRuns(session, focus, () => this.benches.inUse, stage, this.log, this.replay);
    stage.status(null);
    if (!session.joints.length) {
      this.reason = 'This model has no joints to drive.';
      return;
    }
    const rig = standRig(session);
    if (!rig.plant.driven.some(Boolean)) {
      this.reason = 'Nothing on this model can be driven: an equality constraint moves every joint.';
      return;
    }
    this.benches.open(rig);
    const pendulum = pendulumFor(session, rig);
    if (pendulum) {
      this.pendulum = new PendulumDrive(pendulum, stage, this.log);
      stage.status(pendulum.status);
    }
    // The lab's private MjData and the plant's restore both need the model still alive.
    const dispose = session.dispose;
    session.dispose = () => {
      this.dispose();
      dispose.call(session);
    };
  }

  get history(): PhysicsHistory {
    return this.log.history;
  }

  get last(): SimReadout | null {
    return this.log.last;
  }

  get current(): RunStats | null {
    return this.log.current;
  }

  get body(): Transform | null {
    return this.benches.body;
  }

  get ownMotion(): boolean {
    return this.runs.ownMotion;
  }

  get sim(): TrackingSim | null {
    return this.benches.inUse?.sim ?? null;
  }

  get lab(): ControlLab | null {
    return this.benches.inUse?.lab ?? null;
  }

  get onFloor(): boolean {
    return this.benches.onFloor;
  }

  get floorBlock(): string | null | undefined {
    return this.benches.floorBlock;
  }

  setFloor(on: boolean, plan: Plan): Promise<string | null> {
    return this.benches.setFloor(on, () => this.reset(plan));
  }

  shove(): void {
    this.runs.shove();
  }

  reset(plan: Plan): void {
    const bench = this.benches.inUse;
    if (!bench || this.benches.disposed) return;
    bench.rig.plant.enter();
    this.runs.begin(this.runs.referenceFor(plan));
    this.pendulum?.begin(bench.sim);
  }

  /** Change what a double pendulum is doing, and start over on it. */
  setPendulum(task: PendulumTask, motors: PendulumMotors, plan: Plan): void {
    const p = this.pendulum?.run;
    if (!p) return;
    this.lab?.practice.halt();
    p.task = task;
    p.motors = motors;
    this.reset(plan);
  }

  /** Knock it, right now. */
  knock(): void {
    const p = this.pendulum?.run;
    if (p && p.task !== 'lab') this.sim?.knock(p.knock);
  }

  release(): void {
    this.benches.release();
  }

  learn(method: Method, plan: Plan): void {
    this.stage.clearRuns();
    this.replay.clear();
    const { rig, sim } = this.benches.inUse!;
    if (method === 'balance') {
      const hold = { q: rig.home, qd: rig.home.map(() => 0) };
      this.lab?.practice.learn(method, sampleReference(() => hold, BALANCE_SECONDS, sim.dt));
    } else this.lab?.practice.learn(method, this.runs.referenceFor(plan));
  }

  /** Advance simulated time to follow wall time; returns joint positions. */
  advance(dtWall: number, plan: Plan): number[] | null {
    const bench = this.benches.inUse;
    if (!bench) return null;
    // A robot loaded while already in this mode never got the mode's entry reset.
    if (!this.runs.begun) this.reset(plan);
    const { sim, lab, rig } = bench;
    if (this.pendulum && this.pendulum.run.task !== 'lab') return this.pendulum.drive(sim, dtWall);
    if (lab.running) return this.replay.show(dtWall, sim, this.runs.reference?.q.length ?? 0, (q, root) => this.benches.draw(q, root));
    const q = this.runs.advance(dtWall, plan);
    if (rig.stand) {
      const a = rig.stand.rootAdr;
      this.benches.draw(q, Array.from((rig.handle.data as unknown as { qpos: Float64Array }).qpos.subarray(a, a + 7)));
    }
    return q;
  }

  /** Give whatever is running headless its slice of this frame. */
  tick(dt: number): void {
    const deadline = performance.now() + Math.min(LEARN_SHARE * dt * 1000, LEARN_MAX);
    this.pendulum?.run.think(deadline);
    this.lab?.practice.tick(deadline);
  }

  dispose(): void {
    this.benches.dispose();
  }
}
