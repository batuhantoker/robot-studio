/** The robots of a stage that have a job, once they are there: they work on its clock, after everything else has moved. */
import type { Good } from '../goods';
import { made } from '../kinds';
import { say } from '../people/jobs/words';
import type { Mate, Say } from '../run/behaviour';
import type { Plant } from '../run/plant';
import { type Covers, type Does, ORDER } from '../surface/finishes';
import type { Arm } from './arm/types';
import { Brush } from './cover/brush';
import { Finisher } from './cover/finisher';
import { type JobSet, PLACE, hasJob } from './fields';
import { type Brought, StandIn } from './work/stand-in';
import { Worker } from './work/worker';

/** The stage goes on for so long at the most until there is something to do, and is looked at so often (s). */
const SOON = 120, LOOKS = 0.1;

/** One that carries things about, or one that goes all over a part. */
export type AtWork = Worker | Finisher;

/** Somebody who does the job of a robot that hasn't come. */
type Hand = StandIn | Brush;

export class Team {
  /** What a robot that hasn't come yet will go over parts with; whoever knows says so. */
  wears: (key: string) => Covers | null = () => null;
  private readonly workers = new Map<string, AtWork>();
  /** Why a robot can't do its job, whatever stands on the stage. */
  private readonly unfit = new Map<string, Say>();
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

  /** What a robot with a job does; null for one that has none, or isn't there yet. */
  says(key: string): Say | null {
    const worker = this.workers.get(key);
    return worker?.lets ?? worker?.says ?? this.unfit.get(key) ?? this.standIns.get(key)?.says ?? null;
  }

  /** Those that go all over what an item holds, and will once they have come. */
  crew(item: string): Mate[] {
    return (this.plant.layout.site.robots ?? []).filter((r) => r.set?.on === item).flatMap(({ key }) => {
      const one = this.workers.get(key) ?? this.standIns.get(key), covers = one || this.unfit.has(key) ? null : this.wears(key);
      if (one) return 'mate' in one ? [one.mate] : [];
      return covers ? [{ does: covers.does, gets: true, through: 0, clear: true }] : [];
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
    if (there && there instanceof Finisher === !!arm.covers) there.moved(arm);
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
    const { plant } = this, brushes: Brush[] = [];
    return new Map((plant.layout.site.robots ?? []).flatMap(({ key, at, entry }): [string, Hand][] => {
      const job = this.jobOf(key), covers = job?.on ? this.wears(key) : null;
      if (!job || !covers) return job ? [[key, new StandIn(plant, key, at, job, entry)]] : [];
      const brush = new Brush(plant, key, at, job, covers, () => brushes.filter((b) => b !== brush));
      brushes.push(brush);
      return [[key, brush]];
    }));
  }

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
    if (why) this.unfit.set(key, say('blocked', why));
    else this.unfit.delete(key);
  }

  refit(): void {
    for (const [key, worker] of [...this.workers]) {
      const job = this.jobOf(key);
      if (job) worker.refit(job);
      else this.dismiss(key);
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

  /** What it wears says what it does. */
  private employs(key: string, job: JobSet, arm: Arm, q?: readonly number[]): void {
    const { plant } = this, others = () => [...this.workers.values()].filter((w) => w.key !== key), carry = () => others().filter((w) => w instanceof Worker), cover = () => others().filter((w) => w instanceof Finisher);
    this.workers.set(key, arm.covers ? new Finisher(plant, key, job, arm, cover, others, q) : new Worker(plant, key, job, arm, carry, others, q));
  }
}
