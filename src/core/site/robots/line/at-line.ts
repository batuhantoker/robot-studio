/** A robot at a line that units stop at: what falls to it there is worked out bit by bit, done to one unit after the other, and it is out of their way before the line goes on. */
import { builtAt } from '../../line/built';
import { type CraftId, craftOf } from '../../line/crafts/all';
import type { Craft } from '../../line/crafts/craft';
import { type Rides, standing } from '../../line/places/rides';
import { say } from '../../people/jobs/words';
import type { Product } from '../../products/product';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import { Passer } from '../moves/passer';
import { Planner } from '../work/planner';
import { Berth } from './berth';
import { type Feet, type Stands, type Task, nextOf } from './task';
import { type Unit, rollsBy, unitsNear } from './units';

/** It looks about for something to do so often, or where something is wrong (s). */
export const LOOKS = 0.2, STUCK = 1;

export abstract class AtLine<T extends Task = Task> extends Passer {
  says: Say = say('waits', 'Looks for something to do');
  protected abstract readonly does: CraftId;
  /** The number of the last stop it is through with, and of the one it is at. */
  protected through = 0;
  protected n = 0;
  /** What of that unit it can't get to for now. */
  protected readonly misses = new Set<number>();
  /** The last unit it has done something to; so many in a row since then that it had nothing to do to, and why. */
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

  /** What is built where it works. */
  protected get product(): Product {
    return builtAt(this.plant.layout, this.set.on);
  }

  get craft(): Craft {
    return craftOf(this.product, this.does);
  }

  /** What the line has to know of it. */
  get mate(): Mate {
    const { task, through, does } = this;
    return { does, gets: !task?.isReady || task.gets > 0, through, clear: this.isOut && !this.isLed && !this.isUp };
  }

  /** How much of what falls to it it gets to; null until that is known. */
  get gets(): { all: number; some: number; lacks?: Task['lacks'] } | null {
    const { task } = this;
    return task?.isReady ? { all: task.share, some: task.gets, ...(task.lacks && { lacks: task.lacks }) } : null;
  }

  override moved(arm: Arm, isNew?: boolean): void {
    this.forgets();
    super.moved(arm, isNew);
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

  protected abstract planned(berth: Berth): T;

  protected arrives(): void {}

  /** Null while none stands there, or the one before it still rolls by. */
  protected get stands(): Stands | null {
    const { plant, set: { on }, arm: { base }, planner: { far } } = this, m = plant.memory(on) as Rides | undefined, ride = m && standing(m), unit = ride && plant.goods.get(ride.good);
    return unit && !rollsBy(plant, on, base.p, far) ? { unit, stop: ride.stop, n: m.n } : null;
  }

  /** Whether it is out of the way of units that come and go, for all that is left of its way. */
  private get isOut(): boolean {
    const { berth, leg, held, q, t } = this;
    return !!berth && berth.outFrom(leg ?? q, held) <= (leg ? t : 0);
  }

  /** While none stands there one may come, and it keeps out of the way of that, unless it is in there already. */
  protected get keepsOut(): boolean {
    return !this.stands && !!this.berth?.isOut(this.q, this.held);
  }

  /** It is through with a unit, which counts where it did something to it, and won't again at a later stop. `own` is all that it gets to. */
  protected finishes({ unit, n }: Stands, isLast: boolean, own: readonly { i: number }[]): void {
    const { craft } = this, isDone = this.worked === unit.id, isIdle = !isDone && !own.some(({ i }) => craft.wants(unit, i));
    this.through = n;
    if (!isLast) return;
    [this.idle, this.why] = isIdle ? [this.idle + 1, craft.lacks(unit, own.map(({ i }) => i))] : [0, ''];
    if (isDone) this.plant.tally.did(this.key);
  }

  /** What it says until the next unit comes. One that wants nothing may be there for all sorts of reasons, but not two. */
  protected get waiting(): Say {
    return this.idle > 1 ? say('blocked', this.why) : nextOf(this.product);
  }

  /** Whether it is about to do something to the unit there. */
  protected get isAtIt(): boolean {
    return this.says.state === 'works';
  }

  /** The unit has gone that it was about to work on, or past which it was to go. */
  protected isLate(leg: Leg): boolean {
    return this.stands?.n !== this.n && (this.isAtIt || !this.mayGo(leg));
  }

  protected putsBack(): boolean {
    return false;
  }

  protected override hasRoom(stop: Stop): boolean {
    return super.hasRoom(stop) && this.berth?.isOut(stop.out[0], this.held) !== false;
  }

  protected override mayGo(leg: Leg): boolean {
    const { stands, berth, held } = this;
    return !berth || (stands ? berth.passes(leg, stands.stop, held) : !this.keepsOut || berth.staysOut(leg, held));
  }

  protected override get asides(): readonly Stop[] {
    const of = super.asides, at = this.berth;
    if (at && this.free?.of !== of) this.free = { of, all: of.filter((s) => at.isOut(s.out[0])) };
    return at ? this.free!.all : of;
  }

  /** All that its work there hangs on. */
  protected get now(): string {
    const { set: { on, speed }, plant: { layout } } = this, there = layout.items.get(on);
    return JSON.stringify([on, speed, this.product.id, there?.item.at, there?.kind.stops?.(there.it), this.feet(), this.nearby.map(({ p }) => p)]);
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
    const { arm, plant: { layout }, set: { on } } = this, there = layout.items.get(on), stops = there?.kind.stops?.(there.it);
    return (this.line ??= there && stops ? new Berth(arm, there.item.at, stops, this.product, this.nearby) : null);
  }

  /** Where units may stand at other places that it gets near to. */
  private get nearby(): Unit[] {
    return unitsNear(this.plant.layout, this.set.on, this.arm.base.p, this.planner.far);
  }
}
