/** Does the job of a robot at a car line that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import type { Good } from '../../goods';
import { builtAt } from '../../line/built';
import { type CraftId, craftOf } from '../../line/crafts/all';
import type { Craft } from '../../line/crafts/craft';
import { type Cars, standing } from '../../line/places/cars';
import { say } from '../../people/jobs/words';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { JobSet } from '../fields';
import { shareOf } from './shares';
import type { Feet } from './task';

/** It looks for something to do so often, takes so long to a car and back, and is home again after the last of it (s). */
const LOOKS = 0.5, COMES = 4, HOME = 1.5;
const IDLE = say('waits', 'Waits for the next car');

export class ByCar {
  says: Say = IDLE;
  private through = 0;
  /** The last car it has done something to. */
  private worked = '';
  private pause = 0;
  /** What it is at. */
  private now: { car: Good; i: number } | null = null;

  constructor(readonly plant: Plant, private readonly key: string, readonly set: JobSet, private readonly does: CraftId, private readonly feet: Feet) {}

  private get craft(): Craft {
    return craftOf(builtAt(this.plant.layout, this.set.on), this.does);
  }

  get mate(): Mate {
    return { does: this.does, gets: true, through: this.through, clear: true };
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const comes = this.now ? 0 : COMES;
    if (this.now) {
      this.craft.did(this.now.car, this.now.i);
      this.worked = this.now.car.id;
    }
    const { cars, car, i, isLast } = this.look();
    [this.now, this.says, this.pause] = [car && i !== undefined ? { car, i } : null, IDLE, LOOKS];
    if (this.now) [this.says, this.pause] = [say('works', 'Works on the car'), comes + this.craft.time(this.now.i, this.set.speed / 100)];
    else if (car && this.through !== cars!.n) {
      if (isLast && this.worked === car.id) this.plant.tally.did(this.key);
      [this.through, this.pause] = [cars!.n, HOME];
    }
  }

  /** Whether there is something for it to do. */
  next(): boolean {
    return this.look().i !== undefined;
  }

  ends(): void {}

  /** The car that stands there, what falls to it next of that, and whether nothing does at a later stop. */
  private look(): { cars?: Cars; car?: Good; i?: number; isLast?: boolean } {
    const { plant, set: { on }, craft } = this, there = plant.layout.items.get(on), stops = there?.kind.cars?.(there.it), cars = plant.memory(on) as Cars | undefined, ride = cars && standing(cars), car = ride && plant.goods.get(ride.good);
    if (!there || !stops || !car) return { cars };
    const { all, me } = this.feet(), mine = shareOf(craft.at, there.item.at, stops, all, me);
    return { cars, car, i: mine[ride.stop].find((i) => craft.wants(car, i)), isLast: !mine.slice(ride.stop + 1).some((s) => s.length) };
  }
}
