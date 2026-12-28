/** A robot that goes all over a part with its tool, row by row, until it has done all of it that it gets to. */
import { matVec } from '../../../math/linear/mat3';
import { applyTransform } from '../../../math/linear/transform';
import { nameOf, say } from '../../people/jobs/words';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { DONE, type Finish, finishOf } from '../../surface/finishes';
import type { Work } from '../../surface/work';
import { pointsAt } from '../arm/aim';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import { shut } from '../work/errand';
import { Passer } from '../work/passer';
import { Planner } from '../work/planner';
import { Over, type Row } from './over';

/** It looks about for something to do so often, or where something is wrong (s). */
const LOOKS = 0.2, STUCK = 1;

const WORDS = { sand: 'Sands the part', paint: 'Paints the part', scan: 'Scans the part' } as const;

export class Finisher extends Passer {
  says: Say = say('waits', 'Looks for something to do');
  finish: Finish;
  /** Whether its tool runs, and does something to the part. */
  runs = false;
  hits = false;
  /** The number of the last part it is through with. */
  private through = 0;
  /** Whether it has found no way to any of the part. */
  private isShut = false;
  private over: Over | null = null;
  /** The ways on which its tool is at work. */
  private readonly works = new WeakSet<Leg>();

  constructor(plant: Plant, key: string, public set: JobSet, arm: Arm, private readonly team: () => readonly Finisher[], mates: () => readonly Passer[], q: readonly number[] = arm.ready) {
    super(plant, key, arm, mates, q);
    this.finish = finishOf(arm.covers!, set.speed / 100);
  }

  /** What whoever holds the part has to know of it. */
  get mate(): Mate {
    const course = this.over?.course;
    return { does: this.finish.does, gets: !this.isShut && (!course?.isReady || course.gets > 0), through: this.through };
  }

  refit(set: JobSet): void {
    const planner = new Planner(this.plant, this.arm), { over } = this, finish = finishOf(this.finish, set.speed / 100), isAsFast = finish === this.finish;
    if (planner.stands !== this.planner.stands) this.looks(planner);
    else if (set.on === this.set.on && isAsFast) return void (this.set = set);
    [this.set, this.finish, this.over] = [set, finish, null];
    const { there, patch } = this.job, isStill = !over || over.isStill(patch, there?.item.at);
    if (!isStill) this.through = 0;
    if (!isStill || !isAsFast) this.halts();
  }

  override moved(arm: Arm): void {
    this.over = null;
    super.moved(arm);
  }

  /** It is taken off its work. */
  ends(): void {
    this.runs = this.hits = false;
  }

  override step(dt: number): void {
    super.step(dt);
    this.runs = !!this.leg && !this.isUp && this.works.has(this.leg);
    this.hits = this.runs && this.gives();
  }

  protected arrives(): void {}

  protected thinks(): void {
    const { plant, plant: { layout }, key, set: { on }, finish: { does } } = this, isNew = !this.over, over = this.part(), m = plant.memory(on) as Work;
    if (!over) return this.idles(say('blocked', on ? 'Has nothing to work on' : 'Its tool can’t hold things'));
    if (isNew && !over.isBefore(this.rest.out[0])) this.rest = this.planner.begin(this.load, (stop) => this.hasRoom(stop));
    if (!over.course.isReady) return over.course.goesOn();
    if (!over.course.gets) return this.idles(say('blocked', `Can’t reach ${nameOf(layout, on)}`));
    if (m.is !== 'there' || (this.through === m.n && m.job !== does)) return this.idles(say('waits', 'Waits for the next part'));
    if (m.job !== does) return this.idles(say('waits', m.job ? `Waits until it is ${DONE[m.job][1]}` : 'Waits for its turn'));
    const rows = over.left(m.n, m.coats[does], this.alike(on), this.here, this.q);
    if (rows.length) return this.goesOver(over, rows);
    // Where others have been there may be nothing left but what it can't get to.
    this.isShut = over.misses && !over.did && !m.done[does];
    if (this.isShut) {
      over.forgets();
      return this.idles(shut(`Finds no way to ${nameOf(layout, on)}`));
    }
    // It stays at hand for as long as somebody else might leave it something.
    if (this.through !== m.n) plant.tally.did(key);
    this.through = m.n;
    this.idles(say('waits', 'Waits for the next part'));
  }

  /** No tool waits behind the part. */
  protected override hasRoom(stop: Stop): boolean {
    return super.hasRoom(stop) && this.part()?.isBefore(stop.out[0]) !== false;
  }

  /** What holds the part it is to work on, and that. */
  private get job() {
    const there = this.plant.layout.items.get(this.set.on);
    return { there, patch: there?.kind.surface?.(there.it) };
  }

  /** The part as this arm sees it; null where there is none. */
  private part(): Over | null {
    const { arm, planner, gap, finish, job: { there, patch } } = this;
    return (this.over ??= there && patch ? new Over(arm, patch, there.item.at, finish, (poses) => planner.isClear(poses, { gap })) : null);
  }

  /** Those that do the same to it. */
  private alike(on: string): Over[] {
    return this.team().flatMap((o) => (o.set.on === on && o.finish.does === this.finish.does && o.over?.course.isReady ? [o.over] : []));
  }

  /** What it was about to do is done with. */
  protected isLate(): boolean {
    const m = this.plant.memory(this.set.on) as Work | undefined;
    return !m || (this.says.state === 'works' && (m.is !== 'there' || m.job !== this.finish.does));
  }

  protected putsBack(): boolean {
    return false;
  }

  /** The first row that it gets to and where nobody is in its way; else it asks for room for the first it gets to. */
  private goesOver(over: Over, rows: readonly Row[]): void {
    let first: (() => void) | null = null;
    for (const row of rows) {
      const goal = over.stop(row.from), end = over.stop(row.to), along = goal && end && over.along(row), isFree = !!along && this.isOpen(along);
      if (first && along && !isFree) continue;
      const leg = along && this.passes(along, null) ? this.comesTo(over, row, goal) : null;
      if (leg === undefined) return;
      if (!leg || !along) {
        over.marks(row, true);
        continue;
      }
      const goes = () => {
        [this.says, this.isShut] = [say('works', WORDS[this.finish.does]), false];
        this.works.add(along);
        this.starting(leg, goal, () => this.starting(along, end, () => this.did(over, row)), { next: along });
      };
      if (isFree && this.isOpen(leg)) return goes();
      first ??= goes;
    }
    if (first) first();
    else this.waits(0);
  }

  /** On to where a row begins. A tool that lies on the part stays at work from one row to the next. */
  private comesTo(over: Over, row: Row, goal: Stop): Leg | null | undefined {
    const passes = (leg: Leg) => this.passes(leg, null), link = over.link(this.here, row.from);
    if (!link || !passes(link)) return this.planner.trip(this.here, goal, this.load, { swings: true, fits: (leg) => over.isOutside(leg) && passes(leg) });
    if (!this.finish.off) this.works.add(link);
    return link;
  }

  private did(over: Over, row: Row): void {
    over.marks(row);
    this.rests();
    this.thinks();
  }

  /** Its tool as it is now does what it does; false when that is nothing. */
  private gives(): boolean {
    const { arm, arm: { base }, plant, finish, set: { on } } = this, { p, way } = pointsAt(arm, this.q);
    return plant.turn(on)?.gets({ finish, p: applyTransform(base, p), way: matVec(base.R, way) }) ?? false;
  }

  /** Nothing to do: it goes to where it waits. */
  private idles(why: Say): void {
    const { here, rest, planner, load } = this;
    this.says = why;
    this.rests();
    if (here === rest) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = planner.trip(here, rest, load, { swings: true, fits: this.over?.isOutside });
    if (leg === undefined) return;
    if (leg ? !this.starting(leg, rest, () => this.thinks(), { asks: false }) : !this.backs(() => this.thinks())) this.waits(LOOKS);
  }
}
