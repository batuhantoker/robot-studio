/** The robots on the stage that aren't in control: each does its job there, or goes on with what it was left doing, all on one clock. */
import type { Transform } from '../../../core/math/linear/transform';
import type { MotionClip } from '../../../core/motion/types';
import type { Stand } from '../../collision/stage';
import { type RobotSession, pose } from '../../robots/session';
import type { Program } from './program';

export interface Member {
  session: RobotSession;
  /** Null when it holds `q`. */
  program: Program | null;
  q: number[];
  focus: number;
}

export class Crew {
  /** Seconds the stage has played. */
  clock = 0;
  /** Goes up whenever a robot joins or leaves. */
  version = 0;
  /** `start` is the clock reading at which its program stood at 0; `drawn` the one its drawn pose belongs to. */
  private readonly members = new Map<string, Member & { start: number; drawn: number }>();
  private readonly listeners: (() => void)[] = [];
  /** Where its job on the stage will have a robot in so many seconds; null for one that has none. */
  works: (key: string, ahead: number) => number[] | null = () => null;

  /** `settle` stands a robot on the floor again after its pose has changed. */
  constructor(private readonly settle: (key: string, body: Transform | null) => void) {}

  /** `time` is how far its program is, by its own count; without it the program runs with the clock from the start. */
  join(key: string, m: Member, time?: number): void {
    const start = time === undefined ? 0 : this.clock - time / (m.program?.rate ?? 1);
    this.members.set(key, { ...m, start, drawn: NaN });
    this.draw();
    this.changed();
  }

  /** Hand a robot back: how far its program is, and the clip it plays. */
  leave(key: string): { session: RobotSession; time: number; clip: MotionClip | null } | null {
    const m = this.members.get(key);
    if (!m) return null;
    this.members.delete(key);
    this.changed();
    return { session: m.session, time: m.program ? this.own(m, this.clock) : 0, clip: m.program?.clip ?? null };
  }

  session(key: string): RobotSession | null {
    return this.members.get(key)?.session ?? null;
  }

  poses(clock = this.clock): Stand[] {
    return [...this.members].map(([key, m]) => {
      const at = this.works(key, clock - this.clock);
      return { key, session: m.session, running: !!at || !!m.program, ...(at ? { q: at, body: null } : m.program ? m.program.at(this.own(m, clock)) : { q: m.q, body: null }) };
    });
  }

  /** Redraw every robot the clock has moved. */
  draw(): void {
    for (const p of this.poses()) {
      const m = this.members.get(p.key)!, works = !!this.works(p.key, 0), fresh = Number.isNaN(m.drawn);
      if (!fresh && (works ? m.q === p.q : m.drawn === this.clock || !m.program)) continue;
      m.drawn = this.clock;
      // It stays like this once its job is over.
      if (works) m.q = p.q;
      pose(p.session, p.q, 0, m.focus);
      this.settle(p.key, p.body);
    }
  }

  /** Everyone from the beginning. */
  restart(): void {
    this.clock = 0;
    for (const m of this.members.values()) [m.start, m.drawn] = [0, NaN];
  }

  /** What a robot runs, for the list of robots; null when it holds its pose. */
  doing(key: string): string | null {
    return this.members.get(key)?.program?.label ?? null;
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private changed(): void {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  private own(m: { program: Program | null; start: number }, clock: number): number {
    return m.program!.wrap((clock - m.start) * m.program!.rate);
  }
}
