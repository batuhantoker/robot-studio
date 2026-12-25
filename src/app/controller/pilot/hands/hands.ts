/**
 * Driving a humanoid's hands while piloting: a target per hand nudged by keys (in the robot's own forward
 * frame, kept inside the arm's reach), and a grip that shuts the fingers or jaws a hand has.
 */
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import { type Vec3, add, norm, scale, sub } from '../../../../core/math/linear/vec';
import type { BenchFrame } from '../../../../core/motion/paths/work';
import type { RobotSession } from '../../../robots/session';

export type Side = 0 | 1;

/** Seconds a hand takes from fully open to shut. */
const SHUTS = 0.25;

export class Hands {
  /** The hand the keys move (0 left, 1 right). */
  side: Side = 1;
  /** Robot-frame targets; null leaves a hand to the walking swing. */
  readonly targets: [Vec3 | null, Vec3 | null] = [null, null];
  readonly closed: [boolean, boolean] = [false, false];
  /** How far the fingers or jaws of each hand are open, and how far they are to be (m). */
  readonly gaps: [number, number];
  readonly goals: [number, number];

  constructor(private readonly robot: Pick<RobotSession, 'limbs' | 'rigs'>, readonly frame: BenchFrame) {
    this.gaps = [this.grip(0)?.rest ?? 0, this.grip(1)?.rest ?? 0];
    this.goals = [this.grip(0)?.max ?? 0, this.grip(1)?.max ?? 0];
  }

  limb = (side: Side) => (side === 0 ? this.frame.left.limb : this.frame.right.limb);
  arm = (side: Side) => (side === 0 ? this.frame.left : this.frame.right);
  rig = (side: Side) => this.robot.rigs[this.limb(side)] ?? null;
  grip = (side: Side) => this.rig(side)?.grip ?? null;

  /** Where a hand is now, in the robot frame. */
  tip(q: number[], side: Side): Vec3 {
    const l = this.robot.limbs[this.limb(side)];
    return chainFrames(l.chain, limbQ(l, q)).tip.p;
  }

  /** Nudge the active hand: `dir` is (forward, left, up) in the robot's facing; the target starts where the hand is. */
  move(q: number[], dir: Vec3, dt: number, speed: number): void {
    if (!norm(dir)) return;
    const s = this.side, a = this.arm(s), f = this.frame.forward, l = this.frame.side;
    const from = this.targets[s] ?? this.tip(q, s);
    const step = add(add(scale(f, dir[0]), scale(l, dir[1])), [0, 0, dir[2]]);
    const next = add(from, scale(step, speed * dt));
    // Inside a comfortably bent reach, so the arm never locks straight at a target it cannot meet.
    const d = sub(next, a.shoulder), n = norm(d), r = 0.92 * a.length;
    this.targets[s] = n > r ? add(a.shoulder, scale(d, r / n)) : next;
  }

  reset(): void {
    this.targets[0] = this.targets[1] = null;
  }

  get moving(): boolean {
    return this.gaps.some((gap, s) => gap !== this.goals[s]);
  }

  /** Move the fingers or jaws on toward where they are to be. */
  fingers(dt: number): void {
    for (const s of [0, 1] as Side[]) {
      const grip = this.grip(s), left = this.goals[s] - this.gaps[s];
      if (!grip || !left) continue;
      const step = (dt * (grip.max - grip.min)) / SHUTS;
      this.gaps[s] = Math.abs(left) > step ? this.gaps[s] + Math.sign(left) * step : this.goals[s];
      this.shape(s);
    }
  }

  /** Set the fingers or jaws of a hand as far open as it has them. */
  shape(side: Side): void {
    this.grip(side)?.set(this.gaps[side]);
  }
}
