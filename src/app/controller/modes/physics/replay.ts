/** Practice on the stage: every finished run leaves its path, and the robot races through the newest one. */
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import type { RunStats } from '../../../../core/control/score';
import type { RunFrame } from '../../../../physics/control/rollout';
import type { TrackingSim } from '../../../../physics/control/tracking';
import type { RobotSession } from '../../../robots/session';
import { type RunLog, emptyHistory } from './log';
import type { PhysicsStage } from './stage';

interface Replay {
  frames: RunFrame[];
  stats: RunStats;
  /** Share of the run shown so far. */
  at: number;
}

/** Seconds the robot takes to replay one practice run; whatever finishes meanwhile only reaches the fan. */
const REPLAY_SECONDS = 0.9;

export class PracticeReplay {
  private replay: Replay | null = null;
  private waiting: Replay | null = null;

  constructor(
    private readonly session: RobotSession,
    private readonly focus: () => number,
    private readonly stage: PhysicsStage,
    private readonly log: RunLog,
  ) {}

  clear(): void {
    this.replay = this.waiting = null;
  }

  practised(frames: RunFrame[], stats: RunStats, onFloor: boolean): void {
    const { limbs } = this.session;
    const limb = limbs[Math.min(this.focus(), limbs.length - 1)];
    // Overlays ride with a carried robot, so a path on a floor wouldn't stay where it was drawn.
    if (!onFloor) this.stage.addRun(frames.map((f) => chainFrames(limb.chain, limbQ(limb, f.q)).tip.p), stats.score);
    this.waiting = { frames, stats, at: 0 };
  }

  /** The robot on stage races through the newest finished run while the learner works behind it. */
  show(dtWall: number, sim: TrackingSim, steps: number, draw: (q: ArrayLike<number>, root: number[]) => void): number[] {
    if (!this.replay || this.replay.at >= 1) {
      if (!this.waiting) return sim.q();
      this.replay = this.waiting;
      this.waiting = null;
      this.stage.newRun();
      this.log.history = emptyHistory();
    }
    const r = this.replay;
    r.at += dtWall / REPLAY_SECONDS;
    const i = Math.min(Math.floor(r.at * r.frames.length), r.frames.length - 1);
    const f = r.frames[i];
    if (f.root) draw(f.q, f.root);
    else sim.show(f.q);
    this.log.current = r.stats;
    this.log.last = { requested: f.applied, applied: f.applied, error: f.error, saturated: f.applied.map(() => false) };
    this.log.record((steps * sim.dt * i) / r.frames.length);
    return f.q;
  }
}
