/** A robot that takes panels off their conveyor and puts them on the units that stop before it. It has the next one in its hand by the time a unit comes. */
import { out } from '../../../frames';
import type { Good } from '../../../goods';
import { isGlued, lays, needsGlue } from '../../../line/crafts/glue';
import type { Hangers } from '../../../line/hangers/conveyor';
import { nameOf, say } from '../../../people/jobs/words';
import { nameIn, partOf, whatOf } from '../../../products/all';
import type { Stop } from '../../arm/types';
import type { JobSet } from '../../fields';
import { frameOf, ridesAt } from '../../moves/held';
import { lost, noWay } from '../../work/why';
import type { Berth } from '../berth';
import { Ways } from '../ways';
import { Fits } from './fits';
import { type Nozzle, nozzleBy } from './glued';
import { Handler, OPENS, wordOf } from './handler';
import { broughtBy, isShared, piecesOf } from './shares';
import type { Fit } from './whole';

/** It holds a panel in its place until that is fixed, and a wheel until all its nuts are tight (s). */
const HOLDS = 3, BOLTS = 6;
const NEEDS = {
  nozzle: 'Needs a glue nozzle near it', bolts: 'Needs a wheel gripper for wheels', cups: 'Needs a panel gripper for these pieces', hold: 'Finds no hold on these pieces', strength: 'These pieces are too heavy for it',
};

export class Fitter extends Handler {
  protected readonly does = 'fit';
  /** On the way to a unit, and at one with a panel for it. */
  private isBringing = false;
  /** The glass it leads past a nozzle. */
  private glues: { good: Good; by: NonNullable<Fit['glue']> } | null = null;
  private onto: { unit: Good; i: number } | null = null;
  /** Whether units that come here want something of it. */
  private isOfUse = false;

  override step(dt: number): void {
    super.step(dt);
    const { glues, leg, t, plant } = this, on = glues && leg === glues.by.leg && !this.isUp ? glues.by.laid(t) : 0;
    if (!glues || !on) return;
    lays(glues.good, on);
    if (on < 1) plant.tell(glues.by.id, 'glue');
  }

  private get nozzle(): Nozzle | null {
    const { plant: { layout }, arm: { base: { p } }, planner: { far } } = this;
    return nozzleBy(layout, p, far);
  }

  protected override get now(): string {
    const { plant: { layout }, set: { on, from } } = this, there = layout.items.get(from);
    return super.now + JSON.stringify([from, there?.item.at, there?.it.set, piecesOf(layout, on, this.feet), this.nozzle]);
  }

  /** What its conveyor brings no more is gone, as is all that hung there. */
  override refit(set: JobSet): void {
    const { plant, held } = this, panels = broughtBy(plant.layout, set.from);
    if (held && panels.length && !panels.includes(held.good.what)) {
      plant.drop(held.good);
      [this.held, this.onto, this.glues] = [null, null, null];
    }
    super.refit(set);
  }

  protected override get isAtIt(): boolean {
    return this.isBringing;
  }

  /** What it holds is on the unit, or back on its hanger. */
  override ends(): void {
    const { plant, held, arm, q, set: { from } } = this;
    if (this.onto) this.isOn();
    else if (held && !(held.fixed && plant.put(held.good, from, ridesAt(arm, q, held.fixed)))) plant.drop(held.good);
    this.held = null;
  }

  /** Before its conveyor, as it takes a panel there, or with the one in its hand. */
  protected override get start(): Stop | null {
    const { held } = this, fits = this.plans(), own = held ? fits?.all.find((f) => f.what === held.good.what)?.off : fits?.all[0]?.near ?? fits?.near();
    return own ?? null;
  }

  /** What falls to it, in the order that it has to know about: what it holds, what the unit there wants, and what its conveyor has at the front or will have next. */
  private get share(): { i: number; stop: number }[] {
    const { plant, plant: { layout }, key, held, stands, craft, product, set: { on, from } } = this, panels = broughtBy(layout, from), many = panels.length, n = (plant.memory(from) as Hangers | undefined)?.n ?? 0;
    const after = ({ i }: { i: number }) => {
      const what = whatOf(product, product.pieces[i]), comes = (panels.indexOf(what) - (n % many) + many) % many;
      return what === held?.good.what ? -1 : stands && craft.wants(stands.unit, i) ? comes : many + comes;
    };
    return isShared(layout, from, key) ? [] : piecesOf(layout, on, this.feet).sort((a, b) => after(a) - after(b));
  }

  protected planned(berth: Berth): Fits {
    const { plant, plant: { layout }, arm, planner, held, share, set: { from } } = this, there = layout.items.get(from), ways = new Ways(plant, arm, planner, berth);
    this.ways = ways;
    const hung = new Map(there?.kind.brings?.(there.it).map(({ what, at }) => [what, frameOf(out(there.item.at, at))]));
    return new Fits({ arm, planner, berth, ways, hung, share, held, nozzle: this.nozzle });
  }

  protected thinks(): void {
    const { plant, plant: { layout }, key, held, craft, set: { on, from } } = this, fits = this.plans();
    [this.isBringing, this.glues, this.onto] = [false, null, null];
    if (!fits) return this.idles(say('blocked', 'Has no line to put pieces on'));
    if (!fits.canBegin || this.getsOut(fits)) return;
    if (!broughtBy(layout, from).length) return this.idles(say('blocked', 'Needs an overhead conveyor to take from'));
    if (isShared(layout, from, key)) return this.idles(say('blocked', `Another robot takes from ${nameOf(layout, from)}`));
    if (!fits.own.length) return this.idles(say('waits', 'Others do all of it'));
    if (!fits.all.length) {
      // None stops for it, so it looks at those that come by.
      const [unit] = plant.on(on);
      if (unit) this.idle?.sees(unit, false);
      return this.idles(this.idle?.isSpare ? this.waiting : fits.lacks ? say('blocked', NEEDS[fits.lacks]) : lost(`Can’t get pieces to ${nameOf(layout, on)}`));
    }
    const { stands } = this;
    if (stands && this.n !== stands.n) this.misses.clear();
    this.n = stands?.n ?? this.n;
    const wanted = stands && this.through !== stands.n ? fits.all.filter((f) => f.stop === stands.stop && !this.misses.has(f.i) && craft.wants(stands.unit, f.i)) : [];
    if (fits.isReady && stands && this.through !== stands.n && !wanted.length) this.finishes(stands, !fits.all.some((f) => f.stop > stands.stop));
    this.isOfUse ||= wanted.length > 0;
    if (held) this.brings(held.good, fits, wanted);
    else this.fetches(fits, wanted);
  }

  /** The panel at the front, or the conveyor goes on until one is there that this unit wants. Without a unit it takes what the next one will. */
  private fetches({ all, isReady }: Fits, wanted: readonly Fit[]): void {
    const { plant, plant: { layout }, stands, craft, set: { from } } = this, front = plant.on(from).find((g) => plant.free(g)), panels = broughtBy(layout, from), comes = panels[(plant.memory(from) as Hangers).n % panels.length], fit = all.find((f) => f.what === comes);
    const isGood = !!fit && (wanted.length ? wanted.includes(fit) : this.isOfUse);
    // It may still find out how to put that one on.
    if (!isReady && !fit && (!stands || craft.wants(stands.unit, this.product.pieces.indexOf(nameIn(comes))))) return;
    if (!isGood && (!fit || wanted.length)) plant.tell(from, 'next');
    if (!front || !isGood) return this.idles(wanted.length ? say('waits', `Waits for ${nameOf(layout, from)}`) : this.waiting, (fit ?? all[0]).near);
    this.says = say('works', `Takes ${wordOf(fit)}`);
    if (this.heads(fit.near, fit, () => this.takes(fit, front), { next: fit.on }) === null) this.idles(noWay(`Finds no way to ${nameOf(layout, from)}`));
  }

  /** Once round past the nozzle with the glass in its hand. */
  private leads(good: Good, fit: Fit, by: NonNullable<Fit['glue']>): void {
    const { plant: { layout } } = this, goes = () => { this.glues = { good, by }; this.sets(by.leg, by.at, () => this.thinks()); };
    this.says = say('works', `Puts glue on ${wordOf(good)}`);
    if (this.heads(by.at, fit, goes, { next: by.leg }) === null) this.idles(noWay(`Finds no way to ${nameOf(layout, by.id)}`));
  }

  /** What it has in its hand to the unit, or back onto its hanger where the unit wants another one. */
  private brings(good: Good, { all, lacks }: Fits, wanted: readonly Fit[]): void {
    const { plant: { layout }, stands, set: { on } } = this, fit = all.find((f) => f.what === good.what);
    if (fit?.glue && !isGlued(good)) return this.leads(good, fit, fit.glue);
    if (fit && stands && wanted.includes(fit)) {
      [this.isBringing, this.says] = [true, say('works', `Brings ${wordOf(good)}`)];
      if (this.heads(fit.before, fit, () => this.puts(fit, good, stands.unit), { next: fit.in, gives: () => this.misses.add(fit.i) }) !== null) return;
      this.misses.add(fit.i);
      return void (this.says = noWay(`Finds no way to ${nameOf(layout, on)}`));
    }
    if (fit && wanted.length && this.hangsBack(fit, good)) return;
    // With that in its hand there is nothing it can do for this one.
    if (stands && wanted.length) this.through = stands.n;
    const why = () => (lacks === 'nozzle' && needsGlue(good.what) ? say('blocked', NEEDS[lacks]) : lost(`Can’t get ${wordOf(good)} to ${nameOf(layout, on)}`));
    this.idles(fit ? this.waiting : why(), fit?.off);
  }

  private puts(fit: Fit, good: Good, unit: Good): void {
    const { plant, arm: { grip: { max } }, set: { from } } = this;
    [this.isBringing, this.onto, this.says] = [false, { unit, i: fit.i }, say('works', `Puts ${wordOf(good)} on`)];
    // The hanger that it came from isn't needed any more, if it is still there.
    if (!plant.on(from).some((g) => plant.free(g))) plant.tell(from, 'next');
    this.sets(fit.in, fit.there, () => {
      const bolts = partOf(good.what).by === 'bolts';
      if (bolts) this.says = say('works', `Bolts ${wordOf(good)} on`);
      this.waits(bolts ? BOLTS : HOLDS, () => {
        this.isOn();
        this.waits(OPENS, () => void this.starting(fit.out, fit.before, () => this.thinks()), max);
      });
    });
  }

  /** The unit has it now. */
  private isOn(): void {
    const { plant, craft, held, onto } = this;
    craft.did(onto!.unit, onto!.i);
    plant.drop(held!.good);
    [this.worked, this.held, this.onto] = [onto!.unit.id, null, null];
  }
}
