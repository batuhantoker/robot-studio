/** What the panel and the graphs read of whatever moves the robot: its latest readout, score so far and history. */
import type { RunStats } from '../../../../core/control/score';
import type { SimReadout } from '../../../live/bus';

export interface PhysicsHistory {
  t: number[];
  error: number[][];
  applied: number[][];
  requested: number[][];
}

const KEEP = 600;

export const emptyHistory = (): PhysicsHistory => ({ t: [], error: [], applied: [], requested: [] });

export class RunLog {
  history = emptyHistory();
  last: SimReadout | null = null;
  /** The run in progress, so far. */
  current: RunStats | null = null;

  record(t: number): void {
    const h = this.history;
    h.t.push(t);
    h.error.push(this.last!.error);
    h.applied.push(this.last!.applied);
    h.requested.push(this.last!.requested);
    if (h.t.length > KEEP) for (const k of ['t', 'error', 'applied', 'requested'] as const) h[k].shift();
  }
}
