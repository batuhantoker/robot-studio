/** The robots of a stage that have a job, once they are there: they work on its clock, after everything else has moved. */
import type { Good } from '../goods';
import { made } from '../kinds';
import { say } from '../people/jobs/words';
import type { Mate, Say } from '../run/behaviour';
import type { Plant } from '../run/plant';
import { type Does, ORDER } from '../surface/finishes';
import type { Wears } from '../surface/tools';
import type { Arm } from './arm/types';
import type { Feet } from './car/at-car';
import type { Brush } from './cover/brush';
import { Finisher } from './cover/finisher';
import { type JobSet, PLACE, hasJob } from './fields';
import { type AtWork, type Hand, doesAt, employed, isStill, standIn, wornBy } from './roles';
import { type Brought, StandIn } from './work/stand-in';

/** The stage goes on for so long at the most until there is something to do, and is looked at so often (s). */
const SOON = 120, LOOKS = 0.1;

export class Team {
  /** What a robot that hasn't come yet will do to parts that stand still; whoever knows says so. */
  wears: (key: string) => Wears | null = () => null;
  private readonly workers = new Map<string, AtWork>();
  /** Why a robot can't do its job, whatever stands on the stage; with its arm for one that might do another. */
  private readonly unfit = new Map<string, { says: Say; arm?: Arm }>();
  private standIns: ReadonlyMap<string, Hand> = new Map();

  constructor(private readonly plant: Plant) {}

  /** The job a robot has; null when it has none. */
  jobOf(key: string): JobSet | null {
    const set = this.plant.layout.site.robots?.find((r) => r.key === key)?.set;
    return hasJob(set) ? (made(PLACE, { set: set! }).set as JobSet) : null;
  }

  worker(key: string): AtWork | undefined {
    return this.workers.get(key);
  }

  /** Whether it has come, to work or in vain. */
  has(key: string): boolean {
    return this.workers.has(key) || this.unfit.has(key);
  }

  /** What a robot with a job does; null for one that has none, or isn't there yet. */
  says(key: string): Say | null {
    const worker = this.workers.get(key);
    return worker?.lets ?? worker?.says ?? this.unfit.get(key)?.says ?? this.standIns.get(key)?.says ?? null;
  }

  /** Those that work on what stands still at an item, and will once they have come. */
  crew(item: string): Mate[] {
    return (this.plant.layout.site.robots ?? []).filter((r) => r.set?.on === item).flatMap(({ key }) => {
      const one = this.workers.get(key) ?? this.standIns.get(key), does = one || this.unfit.has(key) ? null : doesAt(this.plant.layout, item, this.wears(key));
      if (one) return 'mate' in one ? [one.mate] : [];
      return does ? [{ does, gets: true, through: 0, clear: true }] : [];
    });
  }

  /** The share of a part in there that gets done from where they stand, for each thing they do to it; nothing until that is known of all of them. */
  gets(item: string): { does: Does; share: number }[] {
    const keys = (this.plant.layout.site.robots ?? []).filter((r) => r.set?.on === item).map((r) => r.key), all = keys.map((key) => this.workers.get(key)).filter((w) => w instanceof Finisher);
    const coats = all.flatMap(({ coat, finish }) => (coat ? [{ coat, finish }] : []));
    if (coats.length < keys.length) return [];
    return ORDER.flatMap((does) => {
      const some = coats.filter((c) => c.finish.does === does), [one] = some;
      return one ? [{ does, share: one.coat.filter((_, i) => some.some(({ coat, finish }) => coat[i] >= finish.enough)).length / one.coat.length }] : [];
    });
  }

  /** Whether one of them has a good in its hand. */
  holds(good: Good): boolean {
    return !!good.by && this.workers.get(good.by)?.held?.good === good;
  }

  /** A robot has come to its place, its joints at `q`, or to another place. */
  seat(key: string, arm: Arm, q?: readonly number[]): void {
    const there = this.workers.get(key), job = this.jobOf(key);
    this.unfit.delete(key);
    if (there && job && isStill(there, this.plant.layout, job, arm)) there.moved(arm);
    else if (job) this.employs(key, job, arm, q);
  }

  /** `runs` the stage ahead, with somebody standing in for each robot that hasn't come yet; `sees` is told what they bring. */
  standsIn(runs: () => void, sees?: (key: string, did: Brought) => void): void {
    this.standIns = new Map([...this.hands()].filter(([key]) => !this.workers.has(key)));
    for (const [key, one] of this.standIns) if (sees && one instanceof StandIn) one.sees = (did) => sees(key, did);
    runs();
    for (const one of this.standIns.values()) one.ends();
    this.standIns = new Map();
  }

  /** The stage goes on to where something lies ready for one of them, whether they have come yet or not. */
  findsWork(): void {
    const all = [...this.hands().values()];
    for (let t = 0; t < SOON && all.length && !all.map((one) => one.next()).some(Boolean); t += LOOKS) this.plant.advance(LOOKS);
  }

  /** Somebody for each robot that has a job, who needs no arm for it. */
  private hands(): Map<string, Hand> {
    const brushes: Brush[] = [];
    return new Map((this.plant.layout.site.robots ?? []).flatMap((robot): [string, Hand][] => {
      const { key } = robot, job = this.jobOf(key);
      return job ? [[key, standIn(this.plant, key, robot, job, this.wears(key), this.feet(key), brushes)]] : [];
    }));
  }

  /** Where those stand that do the same as this one to the cars that stop there, and what they take things from, whether they have come yet or not. */
  private feet = (key: string): Feet => () => {
    const { layout, layout: { site: { robots = [] } } } = this.plant, on = robots.find((r) => r.key === key)?.set?.on;
    const does = (one: string) => { const there = this.workers.get(one); return doesAt(layout, on, there ? wornBy(there.arm) : this.wears(one)); }, some = robots.filter((r) => r.set?.on === on && !this.unfit.has(r.key) && does(r.key) === does(key));
    return { all: some.map((r) => r.at), from: some.map((r) => String(r.set?.from ?? '')), me: some.findIndex((r) => r.key === key) };
  };

  /** It is steered by hand, its joints at `q`; null once it is let go. */
  leads(key: string, q: readonly number[] | null): void {
    const one = this.workers.get(key);
    if (q) one?.led(q);
    else one?.freed();
  }

  /** What it holds goes back to where it was, or where it was to go. */
  empties(key: string): void {
    this.workers.get(key)?.ends();
  }

  /** It is taken off its work, or can't do it at all. */
  dismiss(key: string, why = ''): void {
    this.workers.get(key)?.ends();
    this.workers.delete(key);
    this.unfit.delete(key);
    if (why) this.unfit.set(key, { says: say('blocked', why) });
  }

  refit(): void {
    for (const [key, { arm }] of [...this.unfit]) {
      const job = this.jobOf(key);
      if (arm && job) this.employs(key, job, arm);
    }
    for (const [key, worker] of [...this.workers]) {
      const job = this.jobOf(key);
      if (!job) this.dismiss(key);
      else if (isStill(worker, this.plant.layout, job, worker.arm)) worker.refit(job);
      else {
        worker.ends();
        this.employs(key, job, worker.arm, worker.q);
      }
    }
  }

  /** Everyone from the beginning, with nothing in their hands. */
  restart(): void {
    for (const [key, { set, arm }] of [...this.workers]) this.employs(key, set, arm);
  }

  clear(): void {
    this.workers.clear();
    this.unfit.clear();
  }

  step(dt: number): void {
    for (const one of [...this.workers.values(), ...this.standIns.values()]) one.step(dt);
  }

  private employs(key: string, job: JobSet, arm: Arm, q?: readonly number[]): void {
    const one = employed(this.plant, key, job, arm, () => [...this.workers.values()].filter((w) => w.key !== key), this.feet(key), q);
    this.unfit.delete(key);
    if (typeof one !== 'string') return void this.workers.set(key, one);
    this.workers.delete(key);
    this.unfit.set(key, { says: say('blocked', one), arm });
  }
}
