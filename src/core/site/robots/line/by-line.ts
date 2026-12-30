/** Does the job of a robot at a unit line that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import type { Good } from '../../goods';
import { builtAt } from '../../line/built';
import { type CraftId, craftOf } from '../../line/crafts/all';
import type { Craft } from '../../line/crafts/craft';
import { type Rides, standing } from '../../line/places/rides';
import type { Product } from '../../products/product';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { JobSet } from '../fields';
import { shareOf } from './shares';
import { type Feet, nextOf, worksOn } from './task';

/** It looks for something to do so often, takes so long to a unit and back, and is home again after the last of it (s). */
const LOOKS = 0.5, COMES = 4, HOME = 1.5;

export class ByLine {
  says: Say;
  private through = 0;
  /** The last unit it has done something to. */
  private worked = '';
  private pause = 0;
  /** What it is at. */
  private now: { unit: Good; i: number } | null = null;

  constructor(readonly plant: Plant, private readonly key: string, readonly set: JobSet, private readonly does: CraftId, private readonly feet: Feet) {
    this.says = nextOf(this.product);
  }

  private get product(): Product {
    return builtAt(this.plant.layout, this.set.on);
  }

  private get craft(): Craft {
    return craftOf(this.product, this.does);
  }

  get mate(): Mate {
    return { does: this.does, gets: true, through: this.through, clear: true };
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const comes = this.now ? 0 : COMES;
    if (this.now) {
      this.craft.did(this.now.unit, this.now.i);
      this.worked = this.now.unit.id;
    }
    const { place, unit, i, isLast } = this.look();
    [this.now, this.says, this.pause] = [unit && i !== undefined ? { unit, i } : null, nextOf(this.product), LOOKS];
    if (this.now) [this.says, this.pause] = [worksOn(this.product), comes + this.craft.time(this.now.i, this.set.speed / 100)];
    else if (unit && this.through !== place!.n) {
      if (isLast && this.worked === unit.id) this.plant.tally.did(this.key);
      [this.through, this.pause] = [place!.n, HOME];
    }
  }

  /** Whether there is something for it to do. */
  next(): boolean {
    return this.look().i !== undefined;
  }

  ends(): void {}

  /** The unit that stands there, what falls to it next of that, and whether nothing does at a later stop. */
  private look(): { place?: Rides; unit?: Good; i?: number; isLast?: boolean } {
    const { plant, set: { on }, craft } = this, there = plant.layout.items.get(on), stops = there?.kind.stops?.(there.it), place = plant.memory(on) as Rides | undefined, ride = place && standing(place), unit = ride && plant.goods.get(ride.good);
    if (!there || !stops || !unit) return { place };
    const { all, me } = this.feet(), mine = shareOf(craft.at, there.item.at, stops, all, me);
    return { place, unit, i: mine[ride.stop].find((i) => craft.wants(unit, i)), isLast: !mine.slice(ride.stop + 1).some((s) => s.length) };
  }
}
