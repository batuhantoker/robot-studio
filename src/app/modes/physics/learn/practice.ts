/** What the lab runs on a private MjData: a learner's lesson, or one headless try of the gains just set. */
import type { Pid } from '../../../../core/control/gains';
import type { RunStats } from '../../../../core/control/score';
import type { BalancePolicy } from '../../../../physics/control/balance';
import type { Rig } from '../../../../physics/control/rig';
import { Rollout, type Reference, type RolloutSetup, type RunFrame } from '../../../../physics/control/rollout';
import type { Gains } from '../../../../physics/control/tracking';
import type { Attempt, Attempts } from './attempts';
import { type BalanceResult, BalanceRun } from './balance-run';
import type { GainGroup } from './groups';
import { LearnRun, type Lesson, type Method } from './run';

export interface LabHooks {
  /** New gains are on the robot; `restart` runs the motion again from the top. */
  onGains(restart: boolean): void;
  /** A learner finished one more run. */
  onPractice(frames: RunFrame[], stats: RunStats): void;
  /** The motion runs are judged on, once there is one. */
  reference(): Reference | null;
}

/** What practice needs of the lab it belongs to. */
export interface PracticeLab {
  gains: Pid[];
  readonly compensate: boolean;
  readonly balance: BalancePolicy | null;
  readonly limits: number[];
  readonly attempts: Attempts;
  groups(): GainGroup[];
  judged(): number[];
  toGains(pid: Pid[]): Gains[];
  record(stats: RunStats): void;
}

export class Practice {
  learner: Lesson | null = null;
  /** The balance network on the robot now, if any. */
  theta: number[] | null = null;
  /** Where a running learner reports; set only while one runs. */
  private board: Attempt[] | null = null;
  private seed = 1;
  /** A headless try of what the faders just set, so a score comes back at once. */
  private trial: Rollout | null = null;

  constructor(private readonly lab: PracticeLab, private readonly rig: Rig, private readonly hooks: LabHooks, private readonly emit: () => void) {}

  get result(): BalanceResult | null {
    return this.learner instanceof BalanceRun ? this.learner.result : null;
  }

  get running(): boolean {
    return !!this.board;
  }

  learn(method: Method, reference: Reference): void {
    const { lab } = this;
    this.halt();
    const groups = lab.groups().map((g) => g.joints);
    this.board = lab.attempts.list();
    if (method === 'balance' && lab.balance) {
      this.theta = null;
      this.learner = new BalanceRun(this.setup(), reference, lab.balance, lab.toGains(lab.gains), (frames, stats) => this.hooks.onPractice(frames, stats));
      this.emit();
      return;
    }
    this.learner = new LearnRun(this.setup(), reference, lab.gains.map((g) => ({ ...g })), { groups, inertia: this.rig.plant.inertia }, method, this.seed++, {
      toGains: (g) => lab.toGains(g),
      onBest: (gains) => this.adopt(gains),
      onRun: (frames, stats) => this.hooks.onPractice(frames, stats),
    });
    this.emit();
  }

  stopLearning(): void {
    if (!this.running) return;
    this.learner!.stop();
    this.concluded();
  }

  /** Stop everything running on a private MjData. */
  halt(): void {
    this.stopLearning();
    this.trial?.dispose();
    this.trial = null;
  }

  /** Spend this frame's budget on the learner, or on the latest try. */
  tick(deadline: number): void {
    if (this.running) {
      this.learner!.tick(deadline);
      if (this.learner!.done) this.concluded();
    } else if (this.trial?.run(deadline)) {
      const stats = this.trial.stats();
      this.trial.dispose();
      this.trial = null;
      this.lab.record(stats);
    }
  }

  tryGains(): void {
    const reference = this.hooks.reference();
    if (!reference || this.running) return;
    this.trial?.dispose();
    this.trial = new Rollout(this.setup(), reference, this.lab.toGains(this.lab.gains));
  }

  private setup(): RolloutSetup {
    const { lab, rig } = this;
    return {
      handle: rig.handle,
      qposAdr: rig.qposAdr,
      dofAdr: rig.dofAdr,
      rest: rig.rest,
      options: { driven: rig.plant.driven, held: rig.plant.held, routes: rig.plant.routes, compensate: lab.compensate },
      joints: lab.judged(),
      limits: lab.limits,
      stand: rig.stand,
    };
  }

  private adopt(gains: Pid[]): void {
    this.lab.gains = gains.map((g) => ({ ...g }));
    this.hooks.onGains(true);
  }

  private concluded(): void {
    if (this.learner instanceof BalanceRun) {
      this.theta = this.learner.theta;
      this.board = null;
      this.hooks.onGains(true);
      this.emit();
      return;
    }
    const { best } = this.learner as LearnRun;
    if (best.stats.score >= 0) {
      this.adopt(best.gains);
      const attempt: Attempt = { who: 'ai', stats: best.stats, gains: best.gains, compensate: this.lab.compensate };
      this.board!.push(attempt);
      this.lab.attempts.remember(attempt);
    }
    this.board = null;
    this.emit();
  }
}
