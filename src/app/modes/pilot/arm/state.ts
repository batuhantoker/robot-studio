/** What the Pilot bar shows of the arm being steered: its state, and for a moment what stopped its tool. */
import type { Stop } from '../../../../core/solvers/ik/servo';
import type { RobotSession } from '../../../robots/session';

/** A stop stays on the bar this long, so creeping along an edge does not flicker it (ms). */
const STOP_MS = 500;

/** What a tool does when it runs, for one that does; whether it runs now, and is too far from a surface for that. */
export interface RunState {
  runs?: string;
  running?: boolean;
  far?: boolean;
}

export interface ArmState extends RunState {
  grips: boolean;
  closed: boolean;
  holding: string | null;
  /** Whether the setting has anything loose the tool can pick up. */
  loose: boolean;
  /** Takes nothing but steel. */
  steel?: boolean;
  /** What kept it from taking the part it closed on, or from laying it down. */
  why?: string | null;
  /** It is on the stage the user built, where what is loose comes and goes. */
  built?: boolean;
  /** Holds the tool's orientation, so it can be pointed. */
  holds: boolean;
  /** Points straight down as it is. */
  down: boolean;
  /** Arms to switch between. */
  arms: number;
  stop: string | null;
  dragging: boolean;
  /** Has a planar base the arrows drive. */
  base: boolean;
}

export class StopNote {
  private stopText: string | null = null;
  private stopAt = -Infinity;

  constructor(private readonly changed: () => void) {}

  get text(): string | null {
    return performance.now() - this.stopAt < STOP_MS ? this.stopText : null;
  }

  say(text: string): void {
    const was = this.text;
    this.stopText = text;
    this.stopAt = performance.now();
    if (was !== text) this.changed();
  }

  /** Say why the joints could not follow the tool. */
  sayStop(s: RobotSession, stop: NonNullable<Stop>): void {
    this.say(stop.kind === 'limit' ? `${s.joints[stop.joint].name} is at its limit` : 'At the edge of its reach');
  }
}
