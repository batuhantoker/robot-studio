/** What Physics draws on the stage, and the pose it finds there. */
import type { Transform } from '../../../../core/math/linear/transform';
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { PendulumStatus } from '../../../state/types';

export interface PhysicsStage {
  newRun(): void;
  addRun(path: Vec3[], score: number): void;
  clearRuns(): void;
  /** Carry the robot on its simulated root; null hands it back to its grounding. */
  setBody(pose: Transform | null): void;
  /** The pose set by hand, which a let-go run starts from. */
  pose(): number[];
  status(s: PendulumStatus | null): void;
}
