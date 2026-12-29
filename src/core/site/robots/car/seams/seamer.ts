/** A robot that goes along the seams or strokes of a car, one after the other, and waits for the next car where it is out of the way. */
import type { Good } from '../../../goods';
import { nameOf, say } from '../../../people/jobs/words';
import type { Say } from '../../../run/behaviour';
import type { Stop } from '../../arm/types';
import { lost, noWay } from '../../work/errand';
import { AtCar, LOOKS, STUCK } from '../at-car';
import type { Berth } from '../berth';
import { shareOf } from '../shares';
import type { Deed } from './chain';
import type { Holding } from './holding';
import { Plan } from './plan';

export abstract class Seamer extends AtCar<Plan> {
  /** What it says while it is at it. */
  protected abstract readonly doing: string;

  protected abstract holding(berth: Berth, isGood: (q: readonly number[], stop: number) => boolean): Holding;
  /** It is where that begins, and does it. */
  protected abstract works(deed: Deed, car: Good, stop: number, then: () => void): void;

  protected get isOut(): boolean {
    return this.here === this.rest && !this.leg;
  }

  protected thinks(): void {
    const { plant: { layout }, here, set: { on }, craft } = this, plan = this.plans();
    if (!plan) return this.idles(say('blocked', on ? 'Has no car line to work at' : 'Its tool can’t hold things'));
    if (!plan.isReady) return plan.goesOn();
    if (!plan.rest) return this.idles(plan.share ? lost(`Can’t reach ${nameOf(layout, on)}`) : say('waits', 'Others do all of it'));
    this.rest = plan.rest;
    const { stands } = this;
    if (stands && this.n !== stands.n) this.misses.clear();
    this.n = stands?.n ?? this.n;
    if (!stands || this.through === stands.n) return this.idles(say('waits', 'Waits for the next car'));
    const { car, stop } = stands, deed = plan.deeds[stop].find(({ i }) => !this.misses.has(i) && craft.wants(car, i));
    if (!deed) {
      this.finishes(stands, !plan.deeds.slice(stop + 1).some((d) => d.length));
      return this.idles(say('waits', 'Waits for the next car'));
    }
    const hop = deed.hop?.after === here ? deed.hop.leg : null, leg = hop ?? plan.way(here, deed.from, stop, (l) => this.passes(l, null));
    if (leg === undefined) return;
    if (!leg && here !== plan.rest) return this.idles(this.says, true);
    if (!leg) {
      this.misses.add(deed.i);
      return void (this.says = noWay(`Finds no way to ${nameOf(layout, on)}`));
    }
    this.says = say('works', this.doing);
    this.starting(leg, deed.from, () => this.works(deed, car, stop, () => this.did(deed, car)), { next: deed.along, gives: () => this.misses.add(deed.i) });
  }

  protected did(deed: Deed, car: Good): void {
    this.craft.did(car, deed.i);
    this.worked = car.id;
    this.here = deed.to;
    this.rests();
  }

  protected planned(berth: Berth): Plan {
    const { arm, planner, craft } = this, { all, me } = this.feet(), { item: { at } } = this.plant.layout.items.get(this.set.on)!;
    const holding = this.holding(berth, (q, stop) => berth.isBeside(q, stop, !arm.welds) && planner.isClear([q], { gap: arm.grip.max }));
    const share = shareOf(craft.at, at, berth.stops, all, me).map((mine) => [...new Set(mine.map(craft.seam))].map((seam) => mine.filter((i) => craft.seam(i) === seam)));
    return new Plan({ arm, planner, berth, holding, share, waits: () => [this.rest, ...this.asides].filter((s: Stop) => this.hasRoom(s)) });
  }

  /** Nothing to do, or no way on from here: it goes to where it waits. */
  private idles(why: Say, asks = false): void {
    const { here, rest, task } = this;
    this.says = why;
    if (!asks) this.rests();
    if (here === rest || (!asks && this.isAside)) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = task ? task.way(here, rest, this.stands?.stop ?? 0) : this.planner.trip(here, rest, this.load, { swings: true, long: true });
    if (leg === undefined) return;
    if (leg ? !this.starting(leg, rest, () => this.thinks(), { asks }) : !this.backs(() => this.thinks())) this.waits(LOOKS);
  }
}
