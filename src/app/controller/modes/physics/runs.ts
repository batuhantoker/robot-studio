/** Tracking the motion on a bench, one scored run after another. */
import { movesJoints } from '../../../../core/control/motion';
import { carriedArm } from '../../../../core/motion/roles';
import type { RunScore, RunStats } from '../../../../core/control/score';
import type { Plan } from '../../../../core/trajectory/plan';
import { defaultWaypoints } from '../../../../core/trajectory/quintic/sample';
import { type Reference, runScore, sampleReference } from '../../../../physics/control/rollout';
import { STAND_SECONDS } from '../../../../physics/control/stand';
import { jointLimits } from '../../../robots/focus';
import type { RobotSession } from '../../../robots/session';
import { player } from '../trajectory';
import type { Bench } from './benches';
import { type RunLog, emptyHistory } from './log';
import type { PracticeReplay } from './replay';
import type { PhysicsStage } from './stage';

/** Physics gets this much of a frame (ms); heavy robots fall behind real time instead of stalling the page. */
export const STEP_BUDGET = 6;
export const MAX_LAG = 0.05;

export class TrackedRuns {
  /** The trajectory leaves the judged joints still, so the lab is running its own test motion. */
  ownMotion = false;
  reference: Reference | null = null;
  private wall = 0;
  private step = 0;
  private run: RunScore | null = null;
  /** Gains changed partway, so this run says nothing about either set. */
  private mixed = false;
  private referencePlan: Plan | null = null;
  private referenceLimb = -1;
  private holdHome: Reference | null = null;
  private restartPending = false;
  /** The limb this run is judging. */
  private limb = 0;
  /** Step the robot fell on, this run. */
  private fell: number | null = null;
  private shoveLeft = 0;
  private target = new Float64Array(0);

  constructor(
    private readonly session: RobotSession,
    private readonly focus: () => number,
    private readonly bench: () => Bench | null,
    private readonly stage: PhysicsStage,
    private readonly log: RunLog,
    private readonly replay: PracticeReplay,
  ) {}

  get begun(): boolean {
    return !!this.run;
  }

  /** Push the robot, right now. */
  shove(): void {
    const stand = this.bench()?.rig.stand;
    if (!stand) return;
    this.shoveLeft = stand.shoveSteps;
    this.mixed = true;
  }

  referenceFor(plan: Plan): Reference {
    const { rig, sim, lab } = this.bench()!;
    if (rig.stand) {
      this.ownMotion = false;
      const hold = { q: rig.home, qd: rig.home.map(() => 0) };
      return (this.holdHome ??= sampleReference(() => hold, STAND_SECONDS, sim.dt));
    }
    const p = this.referencePlan;
    const same = p && p.waypoints === plan.waypoints && p.duration === plan.duration && p.opts === plan.opts && p.pace === plan.pace;
    if (same && this.reference && this.reference !== this.holdHome && this.referenceLimb === this.focus()) return this.reference;
    this.referencePlan = plan;
    this.referenceLimb = this.focus();
    const limits = jointLimits(this.session);
    this.ownMotion = !movesJoints(plan.waypoints, lab.judged());
    const only = carriedArm(this.session.limbs).length ? lab.judged() : undefined;
    const played = this.ownMotion ? { waypoints: defaultWaypoints(limits, this.session.home, only), duration: plan.duration } : plan;
    return sampleReference(player(limits, played), plan.duration, sim.dt);
  }

  begin(ref: Reference): void {
    const { sim, lab, rig } = this.bench()!;
    this.reference = ref;
    this.target = Float64Array.from(ref.q[0]);
    sim.gains = lab.toGains(lab.gains);
    sim.compensate = lab.compensate;
    sim.reset(Array.from(ref.q[0]));
    this.run = runScore({ joints: lab.judged(), limits: lab.limits, stand: rig.stand });
    this.log.history = emptyHistory();
    this.limb = this.focus();
    this.stage.newRun();
    this.replay.clear();
    this.fell = null;
    this.shoveLeft = 0;
    this.wall = 0;
    this.step = 0;
    this.mixed = false;
    this.restartPending = false;
    this.log.current = null;
    this.log.last = null;
  }

  advance(dtWall: number, plan: Plan): number[] {
    const { sim, lab, rig } = this.bench()!;
    const ref = this.referenceFor(plan);
    if (this.restartPending || ref !== this.reference || this.limb !== this.focus()) this.begin(ref);
    const target = this.target;
    this.wall += Math.min(dtWall, MAX_LAG);
    const deadline = performance.now() + STEP_BUDGET;
    while (sim.time < this.wall) {
      if (this.step >= ref.q.length) {
        this.endRun();
        this.begin(ref);
        break;
      }
      if (rig.stand) {
        const up = rig.stand.watch(rig.handle.data, this.step, this.shoveLeft > 0);
        if (this.shoveLeft > 0) this.shoveLeft--;
        if (!up && this.fell === null) this.fell = this.step;
      }
      const net = lab.balance && lab.practice.theta;
      if (net && this.step % lab.balance!.every === 0) lab.balance!.update(rig.handle.data, net, target);
      this.log.last = sim.step(net ? target : ref.q[this.step], ref.qd[this.step]);
      if (this.fell === null) this.run!.add(this.log.last.error, this.log.last.applied, this.log.last.saturated);
      this.step++;
      if ((this.step & 15) === 0 && performance.now() > deadline) break;
    }
    this.wall = Math.min(this.wall, sim.time + MAX_LAG);
    sim.sync();
    this.log.current = this.statsNow(ref);
    if (this.log.last) this.log.record(sim.time);
    return sim.q();
  }

  gainsChanged(restart: boolean): void {
    const { sim, lab } = this.bench()!;
    sim.gains = lab.toGains(lab.gains);
    sim.compensate = lab.compensate;
    this.mixed = true;
    if (restart) this.restartPending = true;
    if (!lab.running) this.stage.clearRuns();
  }

  private statsNow(ref: Reference): RunStats {
    return this.run!.stats((this.fell ?? ref.q.length) / ref.q.length);
  }

  private endRun(): void {
    if (!this.mixed) this.bench()!.lab.record(this.statsNow(this.reference!));
  }
}
