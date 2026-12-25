/** The tools that run on a humanoid's hands, one on each: what the left one does goes on while the right one is moved. */
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { RobotSession } from '../../../robots/session';
import { Process } from '../arm/process';
import type { RunState } from '../arm/state';
import { ArmTool } from '../arm/tool';
import type { Hands, Side } from './hands';

const SIDES: Side[] = [0, 1];

export class HandTools {
  private readonly tools: ArmTool[];
  private readonly processes: Process[];

  constructor(viewport: Viewport, changed: () => void) {
    this.tools = SIDES.map(() => new ArmTool(viewport.overlay));
    this.processes = this.tools.map((t) => new Process(viewport, t, changed));
  }

  /** Take up what the hands of a robot carry. */
  enter(s: RobotSession, hands: Hands): void {
    for (const side of SIDES) Object.assign(this.tools[side], { s, limb: hands.limb(side) });
  }

  exit(): void {
    for (const side of SIDES) {
      this.processes[side].exit();
      this.tools[side].s = null;
    }
  }

  /** Start or stop the one on a hand; false where nothing there runs. */
  toggle(side: Side): boolean {
    return this.processes[side].toggle();
  }

  state(side: Side): RunState {
    return this.processes[side].state();
  }

  /** Take away all they have laid. */
  wipe(): void {
    for (const p of this.processes) p.wipe();
  }

  /** One frame of them, with the robot posed at `q`. */
  work(q: number[], dt: number): void {
    for (const p of this.processes) p.work(q, dt);
  }
}
