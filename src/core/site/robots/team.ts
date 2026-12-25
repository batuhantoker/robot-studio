/** The robots of a stage that have a job, once they are there: they work on its clock, after everything else has moved. */
import type { Good } from '../goods';
import { made } from '../kinds';
import { say } from '../people/jobs/words';
import type { Say } from '../run/behaviour';
import type { Plant } from '../run/plant';
import type { Arm } from './arm/types';
import { type JobSet, PLACE, hasJob } from './fields';
import { StandIn } from './work/stand-in';
import { Worker } from './work/worker';

export class Team {
  private readonly workers = new Map<string, Worker>();
  /** Why a robot can't do its job, whatever stands on the stage. */
  private readonly unfit = new Map<string, Say>();
  private standIns: ReadonlyMap<string, StandIn> = new Map();

  constructor(private readonly plant: Plant) {}

  /** The job a robot has; null when it has none. */
  jobOf(key: string): JobSet | null {
    const set = this.plant.layout.site.robots?.find((r) => r.key === key)?.set;
    return hasJob(set) ? (made(PLACE, { set: set! }).set as JobSet) : null;
  }

  worker(key: string): Worker | undefined {
    return this.workers.get(key);
  }

  /** What a robot with a job does; null for one that has none, or isn't there yet. */
  says(key: string): Say | null {
    const worker = this.workers.get(key);
    return worker?.lets ?? worker?.says ?? this.unfit.get(key) ?? this.standIns.get(key)?.says ?? null;
  }

  /** Whether one of them has a good in its hand. */
  holds(good: Good): boolean {
    return !!good.by && this.workers.get(good.by)?.held?.good === good;
  }

  /** A robot has come to its place, its joints at `q`, or to another place. */
  seat(key: string, arm: Arm, q?: readonly number[]): void {
    const there = this.workers.get(key), job = this.jobOf(key);
    this.unfit.delete(key);
    if (there) there.moved(arm);
    else if (job) this.workers.set(key, new Worker(this.plant, key, job, arm, this.others(key), q));
  }

  /** `runs` the stage ahead, with somebody standing in for each robot that hasn't come yet. */
  standsIn(runs: () => void): void {
    const { plant } = this, away = (plant.layout.site.robots ?? []).filter((r) => !this.workers.has(r.key));
    this.standIns = new Map(away.flatMap(({ key, at }) => { const job = this.jobOf(key); return job ? [[key, new StandIn(plant, key, at, job)]] : []; }));
    runs();
    this.standIns = new Map();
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
    for (const [key, { set, arm }] of [...this.workers]) this.workers.set(key, new Worker(this.plant, key, set, arm, this.others(key)));
  }

  clear(): void {
    this.workers.clear();
    this.unfit.clear();
  }

  step(dt: number): void {
    for (const one of [...this.workers.values(), ...this.standIns.values()]) one.step(dt);
  }

  private others = (key: string) => (): Worker[] => [...this.workers.values()].filter((w) => w.key !== key);
}
