/** Puts panels on cars for a robot that hasn't come yet while a stage is run ahead. It takes one off its hanger and has it on the car in the same moment, so that nothing is on the way when the robot comes. */
import type { Good } from '../../../goods';
import type { Layout } from '../../../layout';
import { FIT, PIECES, ahead } from '../../../line/crafts/fit';
import { type Cars, standing } from '../../../line/places/cars';
import { say } from '../../../people/jobs/words';
import { isPane } from '../../../products/car/joints/glue';
import { isWheel } from '../../../products/car/panels';
import type { Mate, Say } from '../../../run/behaviour';
import type { Plant } from '../../../run/plant';
import type { JobSet } from '../../fields';
import type { Feet } from '../at-line';
import { nozzleBy } from './glued';
import { isShared, piecesOf } from './shares';

/** It looks for something to do so often, is home again after the last of it, and is sure for so long of what falls to it (s). */
const LOOKS = 0.5, HOME = 4, SURE = 1;
/** It gets to a nozzle that is no further off (m). */
const FAR = 3;
const IDLE = say('waits', 'Waits for the next car');

interface Piece {
  i: number;
  stop: number;
}

export class ByFit {
  says: Say = IDLE;
  private through = 0;
  /** The last car it has done something to. */
  private worked = '';
  private pause = 0;
  /** When it had the last one on: from then on it gets the next one ready. */
  private since = 0;
  /** What it is at. */
  private now: { car: Good; i: number } | null = null;
  private known: { layout: Layout; at: number; pieces: readonly Piece[] } | null = null;

  /** `bolts` for one that puts wheels on, and nothing else. */
  constructor(readonly plant: Plant, private readonly key: string, readonly set: JobSet, private readonly feet: Feet, private readonly bolts = false) {}

  get mate(): Mate {
    return { does: 'fit', gets: this.pieces.length > 0, through: this.through, clear: true };
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const { plant, key, set: { from }, now } = this, front = plant.on(from).find((g) => plant.free(g));
    if (now && front?.what === PIECES[now.i] && plant.take(front, null, key)) {
      FIT.did(now.car, now.i);
      [this.worked, this.since] = [now.car.id, plant.time];
      plant.drop(front);
      plant.tell(from, 'next');
    }
    const { cars, car, wants, isLast } = this.look(), i = wants.find((k) => PIECES[k] === front?.what);
    [this.now, this.says, this.pause] = [null, IDLE, LOOKS];
    if (car && i !== undefined && !now) [this.now, this.says, this.pause] = [{ car, i }, say('works', 'Works on the car'), FIT.time(i, 1) - Math.min(ahead(i), plant.time - this.since)];
    else if (wants.length && !now) plant.tell(from, 'next');
    else if (car && !wants.length && this.through !== cars!.n) {
      if (isLast && this.worked === car.id) plant.tally.did(key);
      [this.through, this.pause] = [cars!.n, HOME];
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
    const { plant: { layout }, key, set: { on, from }, feet, bolts } = this, { all, me } = feet(), at = all[me];
    if (!at || isShared(layout, from, key)) return [];
    const hasGlue = !!nozzleBy(layout, [at.x, at.y, 0], FAR);
    return piecesOf(layout, on, feet).filter(({ i }) => isWheel(PIECES[i]) === bolts && (hasGlue || !isPane(PIECES[i])));
  }

  /** The car that stands there, what it wants of this one, and whether nothing of that falls to a later stop. */
  private look(): { cars?: Cars; car?: Good; wants: number[]; isLast?: boolean } {
    const { plant, set: { on }, pieces } = this, cars = plant.memory(on) as Cars | undefined, ride = cars && standing(cars), car = ride && plant.goods.get(ride.good);
    if (!car) return { cars, wants: [] };
    return { cars, car, wants: pieces.filter(({ i, stop }) => stop === ride.stop && FIT.wants(car, i)).map(({ i }) => i), isLast: !pieces.some(({ stop }) => stop > ride.stop) };
  }
}
