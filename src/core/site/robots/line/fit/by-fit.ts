/** Puts panels on units for a robot that hasn't come yet while a stage is run ahead. It takes one off its hanger and has it on the unit in the same moment, so that nothing is on the way when the robot comes. */
import type { Good } from '../../../goods';
import type { Layout } from '../../../layout';
import { builtAt } from '../../../line/built';
import { craftOf } from '../../../line/crafts/all';
import type { Fitting } from '../../../line/crafts/fit';
import { type Rides, standing } from '../../../line/places/rides';
import { whatOf } from '../../../products/all';
import type { Product } from '../../../products/product';
import type { Mate, Say } from '../../../run/behaviour';
import type { Plant } from '../../../run/plant';
import type { JobSet } from '../../fields';
import { type Feet, nextOf, worksOn } from '../task';
import { nozzleBy } from './glued';
import { isShared, piecesOf } from './shares';

/** It looks for something to do so often, is home again after the last of it, and is sure for so long of what falls to it (s). */
const LOOKS = 0.5, HOME = 4, SURE = 1;
/** It gets to a nozzle that is no further off (m). */
const FAR = 3;

interface Piece {
  i: number;
  stop: number;
}

export class ByFit {
  says: Say;
  private through = 0;
  /** The last unit it has done something to. */
  private worked = '';
  private pause = 0;
  /** When it had the last one on: from then on it gets the next one ready. */
  private since = 0;
  /** What it is at. */
  private now: { unit: Good; i: number } | null = null;
  private known: { layout: Layout; at: number; pieces: readonly Piece[] } | null = null;

  /** `bolts` for one that puts wheels on, and nothing else. */
  constructor(readonly plant: Plant, private readonly key: string, readonly set: JobSet, private readonly feet: Feet, private readonly bolts = false) {
    this.says = nextOf(this.product);
  }

  private get product(): Product {
    return builtAt(this.plant.layout, this.set.on);
  }

  private get craft(): Fitting {
    return craftOf(this.product, 'fit') as Fitting;
  }

  /** What a part of a unit is called on the conveyor. */
  private called(i: number): string {
    return whatOf(this.product, this.product.pieces[i]);
  }

  get mate(): Mate {
    return { does: 'fit', gets: this.pieces.length > 0, through: this.through, clear: true };
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const { plant, key, set: { from }, now, craft } = this, front = plant.on(from).find((g) => plant.free(g));
    if (now && front?.what === this.called(now.i) && plant.take(front, null, key)) {
      craft.did(now.unit, now.i);
      [this.worked, this.since] = [now.unit.id, plant.time];
      plant.drop(front);
      plant.tell(from, 'next');
    }
    const { place, unit, wants, isLast } = this.look(), i = wants.find((k) => this.called(k) === front?.what);
    [this.now, this.says, this.pause] = [null, nextOf(this.product), LOOKS];
    if (unit && i !== undefined && !now) [this.now, this.says, this.pause] = [{ unit, i }, worksOn(this.product), craft.time(i, 1) - Math.min(craft.ahead(i), plant.time - this.since)];
    else if (wants.length && !now) plant.tell(from, 'next');
    else if (unit && !wants.length && this.through !== place!.n) {
      if (isLast && this.worked === unit.id) plant.tally.did(key);
      [this.through, this.pause] = [place!.n, HOME];
    }
  }

  /** Whether there is something for it to do. */
  next(): boolean {
    return this.look().wants.length > 0;
  }

  ends(): void {}

  private get pieces(): readonly Piece[] {
    const { plant: { layout, time }, known } = this;
    if (known?.layout === layout && time >= known.at && time - known.at < SURE) return known.pieces;
    this.known = { layout, at: time, pieces: this.own() };
    return this.known.pieces;
  }

  private own(): Piece[] {
    const { plant: { layout }, key, set: { on, from }, feet, bolts, product: { pieces, parts } } = this, { all, me } = feet(), at = all[me];
    if (!at || isShared(layout, from, key)) return [];
    const hasGlue = !!nozzleBy(layout, [at.x, at.y, 0], FAR);
    return piecesOf(layout, on, feet).filter(({ i }) => { const { by } = parts[pieces[i]]; return (by === 'bolts') === bolts && (hasGlue || by !== 'glue'); });
  }

  /** The unit that stands there, what it wants of this one, and whether nothing of that falls to a later stop. */
  private look(): { place?: Rides; unit?: Good; wants: number[]; isLast?: boolean } {
    const { plant, set: { on }, pieces, craft } = this, place = plant.memory(on) as Rides | undefined, ride = place && standing(place), unit = ride && plant.goods.get(ride.good);
    if (!unit) return { place, wants: [] };
    return { place, unit, wants: pieces.filter(({ i, stop }) => stop === ride.stop && craft.wants(unit, i)).map(({ i }) => i), isLast: !pieces.some(({ stop }) => stop > ride.stop) };
  }
}
