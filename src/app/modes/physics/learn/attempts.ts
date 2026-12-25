/** Every try at the gains, on a board per limb, and the best of them kept between visits. */
import type { Pid } from '../../../../core/control/gains';
import type { RunStats } from '../../../../core/control/score';
import { arrays } from '../../../../physics/runtime/arrays';
import type { RobotSession } from '../../../robots/session';
import { type SavedGains, loadGains, saveGains } from './saved';

export interface Attempt {
  who: 'you' | 'ai';
  stats: RunStats;
  gains: Pid[];
  compensate: boolean;
}

export class Attempts {
  private readonly boards = new Map<string, Attempt[]>();

  constructor(private readonly session: RobotSession, private readonly onFloor: boolean, private readonly slot: () => string) {}

  list(): Attempt[] {
    const slot = this.slot();
    if (!this.boards.has(slot)) this.boards.set(slot, []);
    return this.boards.get(slot)!;
  }

  best(who: Attempt['who']): Attempt | null {
    return this.list().filter((a) => a.who === who).reduce<Attempt | null>((b, a) => (!b || a.stats.score > b.stats.score ? a : b), null);
  }

  saved(): SavedGains | null {
    return loadGains(this.saveSlot(), this.session.joints.map((j) => j.name));
  }

  remember(a: Attempt): void {
    const kept = this.saved();
    if (kept && kept.score >= a.stats.score) return;
    saveGains(this.saveSlot(), { names: this.session.joints.map((j) => j.name), gains: a.gains, compensate: a.compensate, score: a.stats.score, who: a.who });
  }

  /** A robot built from parts keeps its id when it gets others; what it weighs tells which it had. */
  private saveSlot(): string {
    const { id, builtOn, handle } = this.session;
    const parts = builtOn ? `:${arrays(handle.model).body_subtreemass[0].toFixed(3)}kg` : '';
    return `${id}${parts}:${this.onFloor ? 'floor' : 'stand'}:${this.slot()}`;
  }
}
