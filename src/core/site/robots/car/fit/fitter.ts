/** A robot that takes panels off their conveyor and puts them on the cars that stop before it. It has the next one in its hand by the time a car comes. */
import { type Vec3, norm, sub } from '../../../../math/linear/vec';
import { FIT } from '../../../car/crafts/fit';
import type { Hangers } from '../../../car/hangers/conveyor';
import { PANELS, type PanelId } from '../../../car/panels';
import { out } from '../../../frames';
import type { Good } from '../../../goods';
import { nameOf, say } from '../../../people/jobs/words';
import type { Say } from '../../../run/behaviour';
import { pointsAt } from '../../arm/aim';
import type { Leg, Stop } from '../../arm/types';
import { frameOf, ridesAt } from '../../moves/held';
import { lost, noWay } from '../../work/errand';
import { AtCar, LOOKS, STUCK } from '../at-car';
import type { Berth } from '../berth';
import { Ways } from '../ways';
import { type Fit, Fits, holdOf } from './fits';
import { broughtBy, isShared, piecesOf } from './shares';

/** Its cups take hold of a panel and let go of it in so long, and it holds one in its place until that is fixed (s). */
const GRIPS = 0.6, OPENS = 0.4, HOLDS = 3;

const NEXT = say('waits', 'Waits for the next car');
/** "front left door", to read on from. */
const word = ({ what }: { what: string }): string => PANELS[what as PanelId].label.toLowerCase();

export class Fitter extends AtCar<Fits> {
  readonly craft = FIT;
  private ways: Ways | null = null;
  /** The panel its cups are at, and where its tool was as they touched it. */
  private touches: { deep: readonly number[]; tip: Vec3 } | null = null;
  /** On the way to a car, and at one with a panel for it. */
  private isBringing = false;
  private onto: { car: Good; i: number } | null = null;
  /** Whether cars that come here want something of it. */
  private isOfUse = false;

  /** How much further than its tool each cup finds the panel now (m); nothing while it is at none. */
  get cups(): readonly number[] | undefined {
    const { touches, held, arm, q } = this, far = touches && !held ? norm(sub(pointsAt(arm, q).p, touches.tip)) : 0;
    return touches?.deep.map((v) => v + far);
  }

  protected get isOut(): boolean {
    const { berth, leg, held, q, t } = this;
    return !!berth && berth.outFrom(leg ?? q, held) <= (leg ? t : 0);
  }

  protected override get now(): string {
    const { plant: { layout }, set: { on, from } } = this, there = layout.items.get(from);
    return super.now + JSON.stringify([from, there?.item.at, there?.it.set, piecesOf(layout, on, this.feet)]);
  }

  protected override isLate(): boolean {
    return this.isBringing && this.stands?.n !== this.n;
  }

  /** What it holds is on the car, or back on its hanger. */
  override ends(): void {
    const { plant, held, arm, q, set: { from } } = this;
    if (this.onto) this.isOn();
    else if (held && !(held.fixed && plant.put(held.good, from, ridesAt(arm, q, held.fixed)))) plant.drop(held.good);
    this.held = null;
  }

  protected planned(berth: Berth): Fits | null {
    const { plant, plant: { layout }, key, arm, planner, held, set: { on, from } } = this, there = layout.items.get(from), ways = new Ways(plant, arm, planner, berth);
    this.ways = ways;
    const hung = new Map(there?.kind.panels?.(there.it).map(({ what, at }) => [what, frameOf(out(there.item.at, at))]));
    return new Fits({ arm, planner, berth, ways, hung, share: isShared(layout, from, key) ? [] : piecesOf(layout, on, this.feet), held });
  }

  protected thinks(): void {
    const { plant: { layout }, key, held, craft, set: { on, from } } = this, fits = this.plans();
    [this.isBringing, this.onto] = [false, null];
    if (!fits) return this.idles(say('blocked', 'Has no car line to put the panels on'));
    if (!fits.isReady) return fits.goesOn();
    if (!broughtBy(layout, from).length) return this.idles(say('blocked', 'Needs a panel conveyor to take from'));
    if (isShared(layout, from, key)) return this.idles(say('blocked', `Another robot takes from ${nameOf(layout, from)}`));
    if (!fits.all.length) return this.idles(fits.share ? lost(`Can’t get panels to ${nameOf(layout, on)}`) : say('waits', 'Others do all of it'));
    const { stands } = this;
    if (stands && this.n !== stands.n) this.misses.clear();
    this.n = stands?.n ?? this.n;
    const wanted = stands && this.through !== stands.n ? fits.all.filter((f) => f.stop === stands.stop && !this.misses.has(f.i) && craft.wants(stands.car, f.i)) : [];
    if (stands && this.through !== stands.n && !wanted.length) this.finishes(stands, !fits.all.some((f) => f.stop > stands.stop));
    this.isOfUse ||= wanted.length > 0;
    if (held) this.brings(held.good, fits, wanted);
    else this.fetches(fits, wanted);
  }

  /** The panel at the front, or the conveyor goes on until one is there that this car wants. Without a car it takes what the next one will. */
  private fetches({ all }: Fits, wanted: readonly Fit[]): void {
    const { plant, plant: { layout }, here, set: { from } } = this, front = plant.on(from).find((g) => plant.free(g)), panels = broughtBy(layout, from), comes = panels[(plant.memory(from) as Hangers).n % panels.length], fit = all.find((f) => f.what === comes);
    const isGood = !!fit && (wanted.length ? wanted.includes(fit) : this.isOfUse);
    if (!isGood && (!fit || wanted.length)) plant.tell(from, 'next');
    if (!front || !isGood) return this.idles(wanted.length ? say('waits', `Waits for ${nameOf(layout, from)}`) : NEXT, (fit ?? all[0]).near);
    this.says = say('works', `Takes the ${word(fit)}`);
    if (here === fit.near) this.takes(fit, front);
    else if (this.heads(fit.near, fit, () => this.takes(fit, front), { next: fit.on }) === null) this.idles(noWay(`Finds no way to ${nameOf(layout, from)}`));
  }

  private takes(fit: Fit, good: Good): void {
    const { plant, key, arm, arm: { grip: { min, max } } } = this, leaves = () => this.sets(fit.leaves, fit.near, () => this.thinks());
    this.touches = { deep: fit.deep, tip: pointsAt(arm, fit.touch.out[0]).p };
    this.sets(fit.on, fit.touch, () => this.waits(GRIPS, () => {
      // It may have gone on when somebody told it to.
      if (!plant.take(good, null, key)) return this.waits(OPENS, leaves, max);
      this.held = { good, hold: holdOf(arm), fixed: fit.fixed };
      this.starting(fit.lifts, fit.off, () => this.thinks());
    }, min));
  }

  /** What it has in its hand to the car, or back onto its hanger where the car wants another one. */
  private brings(good: Good, { all }: Fits, wanted: readonly Fit[]): void {
    const { plant: { layout }, stands, set: { on } } = this, fit = all.find((f) => f.what === good.what);
    if (fit && stands && wanted.includes(fit)) {
      [this.isBringing, this.says] = [true, say('works', `Brings the ${word(good)}`)];
      if (this.heads(fit.before, fit, () => this.puts(fit, good, stands.car), { next: fit.in, gives: () => this.misses.add(fit.i) }) !== null) return;
      this.misses.add(fit.i);
      return void (this.says = noWay(`Finds no way to ${nameOf(layout, on)}`));
    }
    if (fit && wanted.length && this.hangsBack(fit, good)) return;
    // With that in its hand there is nothing it can do for this one.
    if (stands && wanted.length) this.through = stands.n;
    this.idles(fit ? NEXT : lost(`Can’t get the ${word(good)} to ${nameOf(layout, on)}`), fit?.off);
  }

  private puts(fit: Fit, good: Good, car: Good): void {
    const { plant, arm: { grip: { max } }, set: { from } } = this;
    [this.isBringing, this.onto, this.says] = [false, { car, i: fit.i }, say('works', `Puts the ${word(good)} on`)];
    // The hanger that it came from isn't needed any more, if it is still there.
    if (!plant.on(from).some((g) => plant.free(g))) plant.tell(from, 'next');
    this.sets(fit.in, fit.there, () => this.waits(HOLDS, () => {
      this.isOn();
      this.waits(OPENS, () => void this.starting(fit.out, fit.before, () => this.thinks()), max);
    }));
  }

  /** The car has it now. */
  private isOn(): void {
    const { plant, craft, held, onto } = this;
    craft.did(onto!.car, onto!.i);
    plant.drop(held!.good);
    [this.worked, this.held, this.onto] = [onto!.car.id, null, null];
  }

  private hangsBack(fit: Fit, good: Good): boolean {
    const { plant, here, arm, arm: { grip: { max } }, set: { from } } = this, thinks = () => this.thinks();
    if (!plant.places(good, from).length) return false;
    this.says = say('works', `Hangs the ${word(good)} back`);
    if (here !== fit.off) return this.heads(fit.off, fit, thinks) !== null;
    this.sets(fit.lowers, fit.touch, () => {
      if (!plant.put(good, from, ridesAt(arm, this.q, fit.fixed))) return this.sets(fit.lifts, fit.off, thinks);
      this.held = null;
      this.waits(OPENS, () => this.sets(fit.leaves, fit.near, thinks), max);
    });
    return true;
  }

  /** Off to one of its stops as soon as nobody is in the way. Null where there is no way, undefined while that isn't known. */
  private heads(to: Stop, { stop }: Fit, then: () => void, { next, gives }: { next?: Leg; gives?: () => void } = {}): Leg | null | undefined {
    const { here, held, stands } = this, way = (fits: (l: Leg) => boolean) => this.ways!.go(here, to, held, stands?.stop ?? stop, { fits }), leg = way((l) => this.passes(l, held));
    if (leg) this.starting(leg, to, then, { other: way, next, gives });
    return leg;
  }

  /** Nothing to do: it waits there. */
  private idles(why: Say, at?: Stop): void {
    const { here, held, stands } = this;
    this.says = why;
    this.rests();
    if (!at || here === at || this.isAside) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = this.ways!.go(here, at, held, stands?.stop ?? 0);
    if (leg !== undefined && !(leg && this.starting(leg, at, () => this.thinks(), { asks: false }))) this.waits(LOOKS);
  }
}
