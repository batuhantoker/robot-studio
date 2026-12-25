/** The control lab behind Physics mode: the gains on the robot, every attempt at them, and the learner. */
import { type GainKey, type Pid, clampGain, firstGuess, gainRange, inertiaRule } from '../../../../core/control/gains';
import type { RunStats } from '../../../../core/control/score';
import { BalancePolicy } from '../../../../physics/control/balance';
import type { Rig } from '../../../../physics/control/rig';
import type { Gains } from '../../../../physics/control/tracking';
import type { RobotSession } from '../../../robots/session';
import { type Attempt, Attempts } from './attempts';
import { type GainGroup, type Scope, gainGroups } from './groups';
import { type LabHooks, Practice } from './practice';

export class ControlLab {
  gains: Pid[];
  compensate = false;
  scope: Scope;
  readonly balance: BalancePolicy | null;
  readonly attempts: Attempts;
  readonly practice: Practice;
  private readonly start: Pid[];
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly session: RobotSession,
    private readonly rig: Rig,
    private readonly focus: () => number,
    private readonly hooks: LabHooks,
  ) {
    const spec = rig.stand ? null : session.spec;
    this.start = spec ? spec.links.flatMap((l) => l.dofs.map(() => ({ kp: l.kp, ki: 0, kd: l.kd }))) : firstGuess(rig.plant.inertia);
    this.gains = this.start.map((g) => ({ ...g }));
    this.scope = rig.stand ? 'robot' : 'limb';
    const dt = (rig.handle.model.opt as unknown as { timestep: number }).timestep;
    const policy = rig.stand ? new BalancePolicy(rig.stand, session.joints.map((j) => j.name), rig.plant.driven, rig.home, dt) : null;
    this.balance = policy?.usable ? policy : null;
    this.attempts = new Attempts(session, this.onFloor, () => this.boardSlot());
    this.practice = new Practice(this, rig, hooks, () => this.emit());
  }

  /** Joints that can't hold the robot up at home, and what they'd need. */
  get overloaded(): { name: string; needs: number; has: number }[] {
    const { holding, limits, driven } = this.rig.plant;
    return this.session.joints.flatMap((j, k) => (driven[k] && holding[k] > limits[k] ? [{ name: j.name, needs: holding[k], has: limits[k] }] : []));
  }

  get running(): boolean {
    return this.practice.running;
  }

  get limits(): number[] {
    return this.rig.plant.limits;
  }

  get onFloor(): boolean {
    return !!this.rig.stand;
  }

  /** Whether the torque limits in view are our estimate: only some are where an arm states its own and the wheels under it don't. */
  get estimatedLimits(): 'all' | 'some' | null {
    const guessed = this.judged().map((k) => this.rig.plant.estimated[k]);
    return !guessed.some(Boolean) ? null : guessed.every(Boolean) ? 'all' : 'some';
  }

  /** The base stays where it is. */
  get onStand(): boolean {
    return !this.rig.stand && this.session.base !== 'fixed';
  }

  groups(): GainGroup[] {
    return gainGroups(this.session, this.rig.plant.driven, this.scope, this.focus());
  }

  /** The joints being tuned and scored. */
  judged(): number[] {
    return this.groups().flatMap((g) => g.joints);
  }

  range(k: number, key: GainKey) {
    return gainRange(this.rig.plant.inertia[k], key, this.start[k][key]);
  }

  toGains(pid: Pid[]): Gains[] {
    return pid.map((g, k) => ({ ...g, limit: this.limits[k] }));
  }

  on(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setGain(group: GainGroup, key: GainKey, value: number, restart: boolean): void {
    for (const k of group.joints) this.gains[k] = { ...this.gains[k], [key]: value === 0 ? 0 : clampGain(value, this.range(k, key)) };
    this.hooks.onGains(restart);
    if (restart) this.practice.tryGains();
  }

  setCompensate(on: boolean): void {
    this.practice.stopLearning();
    this.compensate = on;
    this.changed();
  }

  setScope(scope: Scope): void {
    this.practice.stopLearning();
    this.scope = scope;
    this.changed();
  }

  /** Back to where the lab opened, or the textbook rule for the joints in view. */
  use(preset: 'start' | 'rule'): void {
    const rule = inertiaRule(this.rig.plant.inertia);
    for (const k of this.judged()) this.gains[k] = { ...(preset === 'rule' ? rule[k] : this.start[k]) };
    this.changed();
  }

  /** Put an earlier try back on the robot, to watch it against the others. */
  useAttempt(a: Pick<Attempt, 'gains' | 'compensate'>): void {
    this.practice.stopLearning();
    this.gains = a.gains.map((g) => ({ ...g }));
    this.compensate = a.compensate;
    this.hooks.onGains(true);
    this.emit();
  }

  /** A clean run of the motion ended on these gains. */
  record(stats: RunStats): void {
    if (this.running) return;
    const list = this.attempts.list();
    const same = (a: Attempt) => a.compensate === this.compensate && a.gains.every((g, k) => g.kp === this.gains[k].kp && g.ki === this.gains[k].ki && g.kd === this.gains[k].kd);
    if (!list.some(same)) {
      const attempt: Attempt = { who: 'you', stats, gains: this.gains.map((g) => ({ ...g })), compensate: this.compensate };
      list.push(attempt);
      this.attempts.remember(attempt);
    }
    this.emit();
  }

  private changed(): void {
    this.hooks.onGains(true);
    this.practice.tryGains();
    this.emit();
  }

  private boardSlot(): string {
    return this.scope === 'robot' ? 'robot' : `limb${this.focus()}`;
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
