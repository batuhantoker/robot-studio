/** The way back to the robot's home for an arm in Pilot: straight there, or round what is in it. */
import { type Search, type Space, detour, straight } from '../../../../../core/trajectory/detour';
import type { RobotSession } from '../../../../robots/session';

/** What a frame may spend on finding the way (ms), and how often a way that turns out blocked is looked for again. */
const BUDGET = 4, TRIES = 8;

export class WayHome {
  private going = false;
  private search: Search<number[][] | null> | null = null;
  /** The poses of its joints still to go through; null while each joint simply goes home. */
  private way: number[][] | null = null;
  private misses = 0;

  /** `clear` tells the poses it may go through, for an arm that looks for its way; null to go straight. */
  constructor(readonly clear: ((s: RobotSession, q: number[]) => boolean) | null) {}

  get on(): boolean {
    return this.going;
  }

  start(): void {
    this.going = true;
    [this.search, this.way, this.misses] = [null, null, 0];
  }

  stop(): void {
    this.going = false;
  }

  /** `q` with the joints `own` a step further on; null while the way is still being looked for. */
  next(s: RobotSession, q: number[], own: number[], step: number): number[] | null {
    if (this.clear && !this.find(s, q, own, this.clear)) return null;
    const to = [...q], { way } = this;
    if (way?.length) {
      const goal = way[0], left = Math.max(...own.map((i, k) => Math.abs(goal[k] - q[i]))), share = Math.min(1, step / Math.max(left, 1e-9));
      // All joints arrive together, or it would leave the line that was looked at.
      own.forEach((i, k) => (to[i] = share < 1 ? q[i] + share * (goal[k] - q[i]) : goal[k]));
      if (share === 1) way.shift();
    } else for (const i of own) to[i] = q[i] + Math.min(Math.max(s.home[i] - q[i], -step), step);
    if (own.every((i) => Math.abs(to[i] - s.home[i]) < 1e-3)) this.going = false;
    return to;
  }

  /** The way it took has something in it after all: look again from here, or leave it at that. */
  blocked(): void {
    if (!this.clear) return;
    this.way = this.search = null;
    if (++this.misses === TRIES) this.going = false;
  }

  /** True once the way is known. */
  private find(s: RobotSession, q: number[], own: number[], clear: NonNullable<WayHome['clear']>): boolean {
    if (this.way) return true;
    const pose = (own_: number[]) => {
      const out = [...q];
      own.forEach((i, k) => (out[i] = own_[k]));
      return out;
    };
    const space: Space = { free: (x) => clear(s, pose(x)), ranges: own.map((i) => s.joints[i].limits) };
    this.search ??= this.look(space, own.map((i) => q[i]), own.map((i) => s.home[i]));
    for (const end = performance.now() + BUDGET; performance.now() < end;) {
      const { done, value } = this.search.next();
      if (!done) continue;
      this.way = value ?? [];
      return true;
    }
    return false;
  }

  private *look(space: Space, from: number[], to: number[]): Search<number[][] | null> {
    if (!this.misses && (yield* straight(space, from, to))) return [to];
    return yield* detour(space, from, to, this.misses);
  }
}
