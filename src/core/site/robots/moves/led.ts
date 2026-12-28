/** An arm that somebody may steer by hand: it keeps what it holds, and once it is let go it finds its way back to its work. */
import type { Transform } from '../../../math/linear/transform';
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Arm, Leg, Stop } from '../arm/types';
import { fixedTo, ridesAt } from './held';
import { Mover } from './mover';
import { Trail } from './trail';

/** It is where it begins when its joints are this near (rad, m). */
const THERE = 1e-3;

export abstract class Led extends Mover {
  abstract says: Say;
  isLed = false;
  /** How what it holds is fixed to it, and the way it has gone, from when it is led until it is back at its work. */
  private fixed: Transform | null = null;
  private trail: Trail | null = null;
  /** Until it has first begun it simply is there. */
  private isNew = true;

  /** Its joints are at `q`; it does nothing by itself until it is let go. */
  led(q: readonly number[]): void {
    const { arm, key, here, leg, t } = this, trail = (this.trail ??= new Trail(here));
    if (leg) trail.along(leg, t);
    if (!this.isLed) this.moved(arm);
    [this.isLed, this.trail] = [true, trail];
    // Whoever steers it may have let go of that.
    if (this.held?.good.by !== key) this.held = null;
    if (this.held) this.fixed ??= fixedTo(arm, this.q, this.held.good.at);
    this.q = [...q];
    trail.goes(q);
    this.carries();
  }

  /** Back to its work, from where that has left it. */
  freed(): void {
    const { isLed, trail } = this;
    if (!isLed) return;
    this.says = say('waits', 'Goes back to its work');
    this.moved(this.arm);
    [this.isLed, this.trail] = [false, trail];
  }

  /** From somewhere else the way it has gone leads nowhere. */
  override moved(arm: Arm): void {
    this.trail = null;
    super.moved(arm);
  }

  override step(dt: number): void {
    if (!this.isLed) super.step(dt);
  }

  protected override carries(): void {
    const { arm, q, held, fixed } = this;
    if (held && fixed) held.good.at = ridesAt(arm, q, fixed);
    else super.carries();
  }

  protected comes(): void {
    const { q, load, planner, trail } = this;
    this.seeks([{ out: [q], lean: 0 }, ...(trail?.stops ?? [])], planner.begin(load, (stop) => this.hasRoom(stop)));
  }

  /** By a way from where it is, or else from the next place back on the way it was led; without any it just is there. */
  private seeks(from: readonly Stop[], rest: Stop, i = 0): void {
    const { q, arm, load, planner, trail, isNew } = this, [begins] = rest.out, isIn = this.isIn(), isOff = q.some((v, k) => Math.abs(v - begins[k]) > THERE);
    const leg = isOff && !(isIn && !i) ? planner.trip(from[i], rest, load, { swings: true, fits: (l) => this.mayGo(l) }) : null, isLast = i === from.length - 1;
    const on = () => (leg ? this.starting(leg, rest, () => this.begins()) : this.begins());
    const back = (way: Leg, to: Stop) => (isIn ? this.sets(way, to, on) : this.starting(way, to, on));
    [this.rest, this.here] = [rest, from[0]];
    if (leg === undefined && !isNew) return void (this.then = () => this.seeks(from, rest, i));
    if (leg && !i) return on();
    if (isOff && !leg && !isLast) return void (this.then = () => this.seeks(from, rest, i + 1));
    if (isOff && trail) return back(trail.back(arm, q, from[i]), from[i]);
    [this.here, this.q] = [rest, [...begins]];
    this.settles();
  }

  private begins(): void {
    this.settles();
    this.thinks();
  }

  /** What it holds is where its hand has it again. */
  private settles(): void {
    [this.fixed, this.trail, this.isNew] = [null, null, false];
    this.carries();
  }
}
