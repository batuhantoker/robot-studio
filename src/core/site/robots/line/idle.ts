/** What a robot at a line makes of units that want nothing of it: all of its work is done before, or something holds it up. */
import { type Good, newGood } from '../../goods';
import type { Craft } from '../../line/crafts/craft';
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import { nextOf } from './task';

export class Idle {
  /** Whether all that falls to it is done before. */
  isSpare: boolean;
  /** So many units in a row wanted nothing, and why the last one didn't. */
  private many = 0;
  private why = '';

  /** `done` is what units come with as far as the line tells, for as long as it has seen none. */
  constructor(private readonly craft: Craft, private readonly own: readonly number[], done: readonly string[]) {
    this.isSpare = this.isDone({ ...newGood(craft.product.id), done: [...done] });
  }

  private isDone(unit: Good): boolean {
    return this.own.every((i) => this.craft.has(unit, i));
  }

  /** One goes on, whether it has done anything to it or not. */
  sees(unit: Good, hasWorked: boolean): void {
    const { craft, own } = this, isIdle = !hasWorked && !own.some((i) => craft.wants(unit, i));
    [this.many, this.why] = isIdle ? [this.many + 1, craft.lacks(unit, own)] : [0, ''];
    this.isSpare = isIdle && this.isDone(unit);
  }

  /** Until the next one comes. One that wants nothing may be there for all sorts of reasons, but not two. */
  get says(): Say {
    const { many, why, isSpare, craft: { product } } = this;
    return many > 1 ? say(isSpare ? 'waits' : 'blocked', why) : nextOf(product);
  }
}
