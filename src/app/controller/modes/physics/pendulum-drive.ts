/** A double pendulum on the bench under a controller of its own: no reference, no score. */
import { barsOf } from '../../../../core/motion/generators/double-pendulum';
import { isPendulum } from '../../../../core/robot/config/pendulum';
import type { Rig } from '../../../../physics/control/rig';
import type { TrackingSim } from '../../../../physics/control/tracking';
import { arrays } from '../../../../physics/runtime/arrays';
import type { RobotSession } from '../../../robots/session';
import type { PendulumStatus } from '../../../state/types';
import type { RunLog } from './log';
import { PendulumRun } from './pendulum-task';
import { MAX_LAG, STEP_BUDGET } from './runs';
import type { PhysicsStage } from './stage';

/** Null on anything but a double pendulum. */
export function pendulumFor(session: RobotSession, rig: Rig): PendulumRun | null {
  const spec = session.spec, bars = spec && isPendulum(spec) ? barsOf(spec) : null;
  if (!bars) return null;
  // Armature as the plant runs it: the controller has to know what it is pushing against.
  rig.plant.enter();
  const m = arrays(rig.handle.model), armature = rig.dofAdr.map((a) => m.dof_armature[a]) as [number, number];
  rig.plant.leave();
  return new PendulumRun({ ...bars, armature, limit: Math.min(...rig.plant.limits) });
}

export class PendulumDrive {
  private wall = 0;
  private reported: PendulumStatus | null = null;

  constructor(readonly run: PendulumRun, private readonly stage: PhysicsStage, private readonly log: RunLog) {}

  begin(sim: TrackingSim): void {
    const p = this.run;
    if (p.task !== 'lab') sim.reset(p.start(this.stage.pose()));
    this.wall = 0;
    this.report();
  }

  drive(sim: TrackingSim, dtWall: number): number[] {
    const p = this.run;
    if (p.thinking) {
      this.report();
      return sim.q();
    }
    this.wall += Math.min(dtWall, MAX_LAG);
    const deadline = performance.now() + STEP_BUDGET;
    let n = 0;
    while (sim.time < this.wall) {
      this.log.last = sim.drive((q, qd) => p.torque(q, qd, sim.dt), (q) => p.error(q));
      if ((++n & 15) === 0 && performance.now() > deadline) break;
    }
    this.wall = Math.min(this.wall, sim.time + MAX_LAG);
    sim.sync();
    if (this.log.last) this.log.record(sim.time);
    this.report();
    return sim.q();
  }

  private report(): void {
    const s = this.run.status;
    if (s.task === this.reported?.task && s.motors === this.reported.motors && s.phase === this.reported.phase) return;
    this.reported = s;
    this.stage.status(s);
  }
}
