/** A robot at a line that cars stop at: to each of them it does what falls to it, and is out of their way before the line goes on. */
import type { Craft } from '../../car/crafts/craft';
import { type Cars, standing } from '../../car/places/cars';
import type { Good } from '../../goods';
import { nameOf, say } from '../../people/jobs/words';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Spot } from '../../types';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import { Passer } from '../moves/passer';
import { lost, noWay } from '../work/errand';
import { Planner } from '../work/planner';
import { Berth } from './berth';
import type { Deed } from './chain';
import type { Holding } from './holding';
import { Plan } from './plan';
import { shareOf } from './shares';

/** It looks about for something to do so often, or where something is wrong (s). */
const LOOKS = 0.2, STUCK = 1;

/** Where those stand that do the same to the cars there, the first of them first, and which of them it is. */
export type Feet = () => { all: readonly Spot[]; me: number };

export abstract class AtCar extends Passer {
  says: Say = say('waits', 'Looks for something to do');
  abstract readonly craft: Craft;
  /** What it says while it is at it. */
  protected abstract readonly doing: string;
  /** The number of the last stop it is through with, and of the one it is at. */
  private through = 0;
  private n = 0;
  /** What of that car it can't get to for now. */
  private readonly misses = new Set<number>();
  private berth: Berth | null = null;
  private plan: Plan | null = null;
  /** What that was made for. */
  private made = '';
  private free: { of: readonly Stop[]; all: readonly Stop[] } | null = null;

  constructor(plant: Plant, key: string, public set: JobSet, arm: Arm, private readonly feet: Feet, mates: () => readonly Passer[], q: readonly number[] = arm.ready) {
    super(plant, key, arm, mates, q);
  }

  /** What the line has to know of it. */
  get mate(): Mate {
    const { plan, here, rest, leg, through, craft: { does } } = this;
    return { does, gets: !plan?.isReady || plan.gets > 0, through, clear: here === rest && !leg && !this.isLed && !this.isUp };
  }

  /** How much of what falls to it it gets to; null until that is known. */
  get gets(): { all: number; some: number } | null {
    const { plan } = this;
    return plan?.isReady ? { all: plan.share, some: plan.gets } : null;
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

  /** It is taken off its work. */
  ends(): void {}

  protected abstract holding(berth: Berth, isGood: (q: readonly number[], stop: number) => boolean): Holding;
  /** It is where that begins, and does it. */
  protected abstract works(deed: Deed, car: Good, stop: number, then: () => void): void;

  protected arrives(): void {}

  protected thinks(): void {
    const { plant, plant: { layout }, key, here, set: { on }, craft } = this, plan = this.planned();
    if (!plan) return this.idles(say('blocked', on ? 'Has no car line to work at' : 'Its tool can’t hold things'));
    if (!plan.isReady) return plan.goesOn();
    if (!plan.rest) return this.idles(plan.share ? lost(`Can’t reach ${nameOf(layout, on)}`) : say('waits', 'Others do all of it'));
    this.rest = plan.rest;
    const m = plant.memory(on) as Cars, ride = standing(m), car = ride && plant.goods.get(ride.good);
    if (this.n !== m.n) this.misses.clear();
    this.n = m.n;
    if (!car || this.through === m.n) return this.idles(say('waits', 'Waits for the next car'));
    const deed = plan.deeds[ride.stop].find(({ i }) => !this.misses.has(i) && craft.wants(car, i));
    if (!deed) {
      if (!plan.deeds.slice(ride.stop + 1).some((d) => d.length)) plant.tally.did(key);
      this.through = m.n;
      return this.idles(say('waits', 'Waits for the next car'));
    }
    const hop = deed.hop?.after === here ? deed.hop.leg : null, leg = hop ?? plan.way(here, deed.from, ride.stop, (l) => this.passes(l, null));
    if (leg === undefined) return;
    if (!leg && here !== plan.rest) return this.idles(this.says, true);
    if (!leg) {
      this.misses.add(deed.i);
      return void (this.says = noWay(`Finds no way to ${nameOf(layout, on)}`));
    }
    this.says = say('works', this.doing);
    this.starting(leg, deed.from, () => this.works(deed, car, ride.stop, () => this.did(deed, car)), { next: deed.along, gives: () => this.misses.add(deed.i) });
  }

  protected did(deed: Deed, car: Good): void {
    this.craft.did(car, deed.i);
    this.here = deed.to;
    this.rests();
  }

  /** The car it was about to work on has gone. */
  protected isLate(): boolean {
    const m = this.plant.memory(this.set.on) as Cars | undefined;
    return !m || (this.says.state === 'works' && (!m.stands || m.n !== this.n));
  }

  protected putsBack(): boolean {
    return false;
  }

  protected override hasRoom(stop: Stop): boolean {
    return super.hasRoom(stop) && this.at()?.isOut(stop.out[0]) !== false;
  }

  protected override mayGo(leg: Leg): boolean {
    const m = this.plant.memory(this.set.on) as Cars | undefined, ride = m && standing(m);
    return !ride || this.at()?.passes(leg, ride.stop) !== false;
  }

  protected override get asides(): readonly Stop[] {
    const of = super.asides, at = this.at();
    if (at && this.free?.of !== of) this.free = { of, all: of.filter((s) => at.isOut(s.out[0])) };
    return at ? this.free!.all : of;
  }

  /** All that its work there hangs on. */
  private get now(): string {
    const { set: { on, speed }, plant: { layout } } = this, there = layout.items.get(on);
    return JSON.stringify([on, speed, there?.item.at, there?.kind.cars?.(there.it), this.feet()]);
  }

  private forgets(): void {
    [this.plan, this.berth, this.free, this.made] = [null, null, null, ''];
  }

  /** The line as it sees it; null where there is none. */
  private at(): Berth | null {
    const { arm, plant: { layout }, set: { on } } = this, there = layout.items.get(on), stops = there?.kind.cars?.(there.it);
    return (this.berth ??= there && stops ? new Berth(arm, there.item.at, stops) : null);
  }

  private planned(): Plan | null {
    const { arm, planner, craft, made, now } = this;
    if (made !== now) this.forgets();
    this.made = now;
    const berth = this.at();
    if (!berth || this.plan) return this.plan;
    const { all, me } = this.feet(), { item: { at } } = this.plant.layout.items.get(this.set.on)!, holding = this.holding(berth, (q, stop) => berth.isBeside(q, stop, !arm.welds) && planner.isClear([q], { gap: arm.grip.max }));
    const share = shareOf(craft.at, at, berth.stops, all, me).map((mine) => [...new Set(mine.map(craft.seam))].map((seam) => mine.filter((i) => craft.seam(i) === seam)));
    return (this.plan = new Plan({ arm, planner, berth, holding, share, waits: () => [this.rest, ...this.asides].filter((s) => this.hasRoom(s)) }));
  }

  /** Nothing to do, or no way on from here: it goes to where it waits. */
  private idles(why: Say, asks = false): void {
    const { here, rest, plan } = this, m = this.plant.memory(this.set.on) as Cars | undefined;
    this.says = why;
    if (!asks) this.rests();
    if (here === rest || (!asks && this.isAside)) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const stop = (m && standing(m)?.stop) ?? 0, leg = plan ? plan.way(here, rest, stop) : this.planner.trip(here, rest, this.load, { swings: true, long: true });
    if (leg === undefined) return;
    if (leg ? !this.starting(leg, rest, () => this.thinks(), { asks }) : !this.backs(() => this.thinks())) this.waits(LOOKS);
  }
}
