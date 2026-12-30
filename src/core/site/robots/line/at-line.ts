/** A robot at a line that cars stop at: what falls to it there is worked out bit by bit, done to one car after the other, and it is out of their way before the line goes on. */
import type { Transform } from '../../../math/linear/transform';
import type { Good } from '../../goods';
import type { Craft } from '../../line/crafts/craft';
import { type Cars, standing } from '../../line/places/cars';
import { say } from '../../people/jobs/words';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Spot } from '../../types';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import { Passer } from '../moves/passer';
import { Planner } from '../work/planner';
import { Berth, carsAt } from './berth';

/** It looks about for something to do so often, or where something is wrong (s). */
export const LOOKS = 0.2, STUCK = 1;
const NEXT = say('waits', 'Waits for the next car');
/** Cars at other places count when their middles are no further off than it reaches and this (m). */
const HALF = 2.4;

/** Where those stand that do the same to the cars there, the first of them first, what each of them takes things from, and which of them it is. */
export type Feet = () => { all: readonly Spot[]; from: readonly string[]; me: number };

/** What a robot does to each car. */
export interface Task {
  /** It knows all that it can do; enough to begin with; and there is nothing more to find out. */
  isReady: boolean;
  readonly canBegin: boolean;
  readonly isDone: boolean;
  /** Another moment to think. */
  goesOn(): void;
  /** So many of the things that fall to it, and so many it gets to. */
  readonly share: number;
  readonly gets: number;
  /** What it would take to get to more, unless that is another place or a larger arm. */
  readonly lacks?: 'nozzle' | 'bolts' | 'cups';
}

/** A car that stands there, at which stop, and which stand of all that is. */
export interface Stands {
  car: Good;
  stop: number;
  n: number;
}

export abstract class AtCar<T extends Task = Task> extends Passer {
  says: Say = say('waits', 'Looks for something to do');
  abstract readonly craft: Craft;
  /** The number of the last stop it is through with, and of the one it is at. */
  protected through = 0;
  protected n = 0;
  /** What of that car it can't get to for now. */
  protected readonly misses = new Set<number>();
  /** The last car it has done something to; so many in a row since then that it had nothing to do to, and why. */
  protected worked = '';
  private idle = 0;
  private why = '';
  protected task: T | null = null;
  private line: Berth | null = null;
  /** What that was made for. */
  private made = '';
  private free: { of: readonly Stop[]; all: readonly Stop[] } | null = null;

  constructor(plant: Plant, key: string, public set: JobSet, arm: Arm, protected readonly feet: Feet, mates: () => readonly Passer[], q?: readonly number[]) {
    super(plant, key, arm, mates, q);
  }

  /** What the line has to know of it. */
  get mate(): Mate {
    const { task, through, craft: { does } } = this;
    return { does, gets: !task?.isReady || task.gets > 0, through, clear: this.isOut && !this.isLed && !this.isUp };
  }

  /** How much of what falls to it it gets to; null until that is known. */
  get gets(): { all: number; some: number; lacks?: Task['lacks'] } | null {
    const { task } = this;
    return task?.isReady ? { all: task.share, some: task.gets, ...(task.lacks && { lacks: task.lacks }) } : null;
  }

  override moved(arm: Arm): void {
    this.forgets();
    super.moved(arm);
  }

  refit(set: JobSet): void {
    const planner = new Planner(this.plant, this.arm), isOther = planner.stands !== this.planner.stands;
    this.set = set;
    if (isOther) this.looks(planner);
    if (!isOther && this.made === this.now) return;
    this.forgets();
    this.halts();
  }

  /** Whether there is more to find out about what falls to it here; it thinks about that on its way somewhere, too. */
  get isThinking(): boolean {
    return !this.task?.isDone && !this.isLed && !this.isUp && !!this.berth;
  }

  get canBegin(): boolean {
    return !!this.task?.canBegin;
  }

  /** One more thought about it. */
  thinksOn(): void {
    this.planner.begins();
    this.plans()?.goesOn();
  }

  /** It is taken off its work. */
  ends(): void {}

  /** Whether it stays out of the way of cars where it is. */
  protected abstract get isOut(): boolean;
  protected abstract planned(berth: Berth): T;

  protected arrives(): void {}

  /** Null while none stands there. */
  protected get stands(): Stands | null {
    const { plant, set: { on } } = this, m = plant.memory(on) as Cars | undefined, ride = m && standing(m), car = ride && plant.goods.get(ride.good);
    return car ? { car, stop: ride.stop, n: m.n } : null;
  }

  /** It is through with a car, which counts where it did something to it, and won't again at a later stop. `own` is all that it gets to. */
  protected finishes({ car, n }: Stands, isLast: boolean, own: readonly { i: number }[]): void {
    const { craft } = this, isDone = this.worked === car.id, isIdle = !isDone && !own.some(({ i }) => craft.wants(car, i));
    this.through = n;
    if (!isLast) return;
    [this.idle, this.why] = isIdle ? [this.idle + 1, craft.lacks(car, own.map(({ i }) => i))] : [0, ''];
    if (isDone) this.plant.tally.did(this.key);
  }

  /** What it says until the next car comes. One that wants nothing may be there for all sorts of reasons, but not two. */
  protected get waiting(): Say {
    return this.idle > 1 ? say('blocked', this.why) : NEXT;
  }

  /** The car it was about to work on has gone. */
  protected isLate(): boolean {
    return this.says.state === 'works' && this.stands?.n !== this.n;
  }

  protected putsBack(): boolean {
    return false;
  }

  protected override hasRoom(stop: Stop): boolean {
    return super.hasRoom(stop) && this.berth?.isOut(stop.out[0], this.held) !== false;
  }

  protected override mayGo(leg: Leg): boolean {
    const { stands } = this;
    return !stands || this.berth?.passes(leg, stands.stop, this.held) !== false;
  }

  protected override get asides(): readonly Stop[] {
    const of = super.asides, at = this.berth;
    if (at && this.free?.of !== of) this.free = { of, all: of.filter((s) => at.isOut(s.out[0])) };
    return at ? this.free!.all : of;
  }

  /** All that its work there hangs on. */
  protected get now(): string {
    const { set: { on, speed }, plant: { layout } } = this, there = layout.items.get(on);
    return JSON.stringify([on, speed, there?.item.at, there?.kind.cars?.(there.it), this.feet(), this.nearby.map(({ p }) => p)]);
  }

  /** What there is to do for it, as things are now; null where there is no line. */
  protected plans(): T | null {
    const { made, now } = this;
    if (made !== now) this.forgets();
    this.made = now;
    const { berth } = this;
    return berth && (this.task ??= this.planned(berth));
  }

  private forgets(): void {
    [this.task, this.line, this.free, this.made, this.idle] = [null, null, null, '', 0];
  }

  /** The line as it sees it; null where there is none. */
  protected get berth(): Berth | null {
    const { arm, plant: { layout }, set: { on } } = this, there = layout.items.get(on), stops = there?.kind.cars?.(there.it);
    return (this.line ??= there && stops ? new Berth(arm, there.item.at, stops, this.nearby) : null);
  }

  /** Where cars may stand at other places that it gets near to. */
  private get nearby(): Transform[] {
    const { arm: { base: { p: [x, y] } }, planner: { far }, plant: { layout }, set: { on } } = this;
    return [...layout.items].flatMap(([id, { item: { at }, kind, it }]) => (id === on || !kind.cars ? [] : carsAt(at, kind.cars(it)))).filter(({ p }) => Math.hypot(p[0] - x, p[1] - y) < far + HALF);
  }
}
