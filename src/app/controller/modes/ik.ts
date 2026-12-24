/** Whole-body IK on target moves, then a replay of the solver's iterates so convergence shows. */
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { type Limb, limbQ } from '../../../core/chain/limbs/types';
import { type Vec3, norm, sub } from '../../../core/math/linear/vec';
import { carriedArm } from '../../../core/motion/roles';
import { solveWholeBody } from '../../../core/solvers/ik/multi';
import type { IkResult } from '../../../core/solvers/ik/types';
import { contactText } from '../../../core/collision/hull';
import { guardPath } from '../../collision/jog';
import { stopper } from '../../collision/touched';
import type { RobotSession } from '../../robots/session';

export class IkMode {
  result: IkResult | null = null;
  /** What the replay ran into before reaching the solution, if anything. */
  blocked: string | null = null;
  private frames: number[][] = [];
  private cursor = 0;

  solve(s: RobotSession, targets: (Vec3 | null)[], q0: number[]): void {
    // A base's limb held where it is needs no solving, and a wheel would come back turned: its angle does not show in where it is.
    const built = carriedArm(s.limbs).length > 0;
    const held = (point: Vec3, l: Limb) => built && !l.role && norm(sub(point, chainFrames(l.chain, limbQ(l, q0)).tip.p)) < 1e-6;
    const active = targets.flatMap((point, limb) => (point && s.limbs[limb] && !held(point, s.limbs[limb]) ? [{ limb, point }] : []));
    this.blocked = null;
    if (!active.length) {
      this.result = null;
      return;
    }
    this.result = solveWholeBody(s.limbs, s.joints, active, q0, { restarts: 4, seed: 1 });
    const replay = guardPath(s, q0, [...this.result.steps.filter((x) => x.attempt === 0).map((x) => x.q).slice(0, 40), this.result.q]);
    this.frames = replay.path;
    this.blocked = replay.contact;
    this.cursor = 0;
  }

  /** Next replay pose; `done` is set exactly once, on the final pose. */
  next(s: RobotSession): { q: number[]; done: boolean } | null {
    if (this.cursor >= this.frames.length) return null;
    // Solved against where the other robots stood; one may have moved into the way since.
    const met = (this.cursor && s.neighbours?.(this.frames[this.cursor])) || [];
    const hit = met.length ? stopper(s.neighbours!(this.frames[this.cursor - 1]))(met) : null;
    if (hit) {
      this.blocked = contactText(hit);
      this.frames.length = this.cursor;
      return { q: this.frames[this.cursor - 1], done: true };
    }
    const q = this.frames[this.cursor++];
    return { q, done: this.cursor === this.frames.length };
  }
}
