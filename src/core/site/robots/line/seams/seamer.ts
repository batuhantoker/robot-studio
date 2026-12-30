/** A robot that goes along the seams or strokes of a unit, one after the other, and waits for the next unit where it is out of the way. */
import type { Good } from '../../../goods';
import { nameOf, say } from '../../../people/jobs/words';
import type { Say } from '../../../run/behaviour';
import type { Leg, Stop } from '../../arm/types';
import { lost, noWay } from '../../work/why';
import { AtLine, LOOKS, STUCK } from '../at-line';
import type { Berth } from '../berth';
import { shareOf } from '../shares';
import { type Deed, before } from './chain';
import type { Holding } from './holding';
import { Plan } from './plan';

export abstract class Seamer extends AtLine<Plan> {
  /** What it says while it is at it. */
  protected abstract readonly doing: string;

  protected abstract holding(berth: Berth, isGood: (q: readonly number[], stop: number) => boolean): Holding;
  /** It is where that begins, and does it. */
  protected abstract works(deed: Deed, unit: Good, stop: number, then: () => void): void;

  protected override get start(): Stop | null {
    return this.task?.rest ?? null;
  }

  protected thinks(): void {
    const { plant: { layout }, here, set: { on }, craft } = this, plan = this.plans();
    if (!plan) return this.idles(say('blocked', on ? 'Has no line to work at' : 'Its tool can’t hold things'));
    if (!plan.isReady) return;
    if (!plan.rest) return this.idles(plan.share ? lost(`Can’t reach ${nameOf(layout, on)}`) : say('waits', craft.none ?? 'Others do all of it'));
    this.rest = plan.rest;
    const { stands } = this;
    if (stands && this.n !== stands.n) this.misses.clear();
    this.n = stands?.n ?? this.n;
    if (!stands || this.through === stands.n) return this.idles(this.waiting);
    const { unit, stop } = stands, deed = plan.deeds[stop].find(({ i }) => !this.misses.has(i) && craft.wants(unit, i));
    if (!deed) {
      this.finishes(stands, !plan.deeds.slice(stop + 1).some((d) => d.length), plan.deeds.flat());
      return this.idles(this.waiting);
    }
    const row = before(deed), step = row.find(({ at }) => at === here);
    let leg: Leg | null | undefined = step?.leg, to = step?.to ?? deed.from;
    // Led away from the middle of a row, it may only get back to where that begins.
    if (!step) for (to of [to, ...row.map(({ at }) => at)]) if ((leg = plan.way(here, to, stop, (l) => this.passes(l, null))) !== null) break;
    if (leg === undefined) return;
    if (!leg && here !== plan.rest) return this.idles(this.says, true);
    if (!leg) {
      this.misses.add(deed.i);
      return void (this.says = noWay(`Finds no way to ${nameOf(layout, on)}`));
    }
    this.says = say('works', `${this.doing} the ${this.product.one}`);
    const isThere = to === deed.from, then = () => (isThere ? this.works(deed, unit, stop, () => this.did(deed, unit)) : this.thinks());
    this.starting(leg, to, then, { next: isThere ? deed.along : undefined, gives: () => this.misses.add(deed.i) });
  }

  protected did(deed: Deed, unit: Good): void {
    this.craft.did(unit, deed.i);
    this.worked = unit.id;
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
    const { here, rest, task } = this, stop = this.stands?.stop ?? 0;
    this.says = why;
    if (!asks) this.rests();
    if (here === rest || (!asks && this.isAside)) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = task ? task.way(here, rest, stop, (l) => this.mayGo(l)) : this.planner.trip(here, rest, this.load, { swings: true, long: true });
    if (leg === undefined) return;
    const on = leg ? { leg, to: rest } : task?.on(here, stop);
    if (on ? !this.starting(on.leg, on.to, () => this.thinks(), { asks }) : !this.backs(() => this.thinks())) this.waits(LOOKS);
  }
}
