/** A robot that goes all over a part with its tool, row by row, until it has done all of it that it gets to. */
import { matVec } from '../../../math/linear/mat3';
import { applyTransform } from '../../../math/linear/transform';
import { nameOf, say } from '../../people/jobs/words';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { DONE, finishOf } from '../../surface/finishes';
import type { Work } from '../../surface/work';
import { pointsAt } from '../arm/aim';
import type { Arm, Leg, Stop } from '../arm/types';
import type { JobSet } from '../fields';
import type { Passer } from '../moves/passer';
import { lost, noWay } from '../work/errand';
import { Planner } from '../work/planner';
import { AtPart } from './at-part';
import type { Over, Row } from './over';

/** It looks about for something to do so often, or where something is wrong (s). */
const LOOKS = 0.2, STUCK = 1;
/** So many rows are looked at in one moment, for the picture to go on meanwhile. */
const SOME = 3;

const WORDS = { sand: 'Sands the part', paint: 'Paints the part', scan: 'Scans the part' } as const;

/** It thinks about which row to go over next: from where, on which part, and what it does then. */
interface Thought {
  here: Stop;
  over: Over;
  n: number;
  goes: Iterator<undefined, () => void>;
}

export class Finisher extends AtPart {
  says: Say = say('waits', 'Looks for something to do');
  /** Whether its tool runs, and does something to the part. */
  runs = false;
  hits = false;
  /** The number of the last part it is through with. */
  private through = 0;
  /** Whether it has found no way to any of the part. */
  private isShut = false;
  private thought: Thought | null = null;
  /** The ways on which its tool is at work. */
  private readonly works = new WeakSet<Leg>();

  constructor(plant: Plant, key: string, set: JobSet, arm: Arm, private readonly team: () => readonly Finisher[], mates: () => readonly Passer[], q: readonly number[] = arm.ready) {
    super(plant, key, set, arm, mates, q);
  }

  /** What whoever holds the part has to know of it. */
  get mate(): Mate {
    const course = this.over?.course;
    return { does: this.finish.does, gets: !this.isShut && (!course?.isReady || course.gets > 0), through: this.through, clear: this.here === this.rest && !this.leg };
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
    const { plant, plant: { layout }, key, here, set: { on }, finish: { does } } = this, isNew = !this.over, over = this.part(), m = plant.memory(on) as Work;
    if (!over) return this.idles(say('blocked', on ? 'Has nothing to work on' : 'Its tool can’t hold things'));
    if (isNew && !over.side.isBefore(this.rest.out[0])) this.rest = this.planner.begin(this.load, (stop) => this.hasRoom(stop));
    if (!over.course.isReady) return over.course.goesOn();
    if (!over.course.gets) return this.idles(lost(`Can’t reach ${nameOf(layout, on)}`));
    if (m.is !== 'there' || (this.through === m.n && m.job !== does)) return this.idles(say('waits', 'Waits for the next part'));
    if (m.job !== does) return this.idles(say('waits', m.job ? `Waits until it is ${DONE[m.job][1]}` : 'Waits for its turn'));
    const { thought: was } = this, isSame = was?.here === here && was.over === over && was.n === m.n, rows = isSame ? null : over.left(m.n, m.coats[does], this.alike(on), here, this.q);
    if (rows?.length !== 0) {
      const { goes } = (this.thought = rows ? { here, over, n: m.n, goes: this.goesOver(over, rows) } : was!), next = goes.next();
      if (next.done) [this.thought] = [null, next.value()];
      return;
    }
    // Where others have been there may be nothing left but what it can't get to.
    this.isShut = over.misses && !over.did && !m.done[does];
    if (this.isShut) {
      over.forgets();
      return this.idles(noWay(`Finds no way to ${nameOf(layout, on)}`));
    }
    // It stays at hand for as long as somebody else might leave it something.
    if (this.through !== m.n) plant.tally.did(key);
    this.through = m.n;
    this.idles(say('waits', 'Waits for the next part'));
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

  /** On to the first row that it gets to and where nobody is in its way, the long way only where no short one leads to any; else it asks for room for the first it gets to. */
  private *goesOver(over: Over, rows: readonly Row[]): Generator<undefined, () => void> {
    const { here, rest } = this, lost = (row: Row) => { if (!over.halves(row)) over.marks(row, true); };
    let first: (() => void) | null = null, some = rows;
    for (const long of [false, true]) {
      const far: Row[] = [];
      for (const [i, row] of some.entries()) {
        if (i && i % SOME === 0) yield;
        const goal = over.stop(row.from), end = over.stop(row.to), along = goal && end && over.along(row), isFree = !!along && this.isOpen(along);
        if (first && along && !isFree) continue;
        const passes = !!along && this.passes(along, null), leg = passes ? yield* this.sure(() => this.comesTo(over, row, goal, along, long)) : null;
        if (!leg || !along) {
          if (passes) far.push(row);
          else lost(row);
          continue;
        }
        const goes = () => {
          [this.says, this.isShut] = [say('works', WORDS[this.finish.does]), false];
          this.works.add(along);
          this.starting(leg, goal, () => {
            over.enters(here, leg, goal);
            this.starting(along, end, () => this.did(over, row));
          }, { next: along, gives: () => over.marks(row, true) });
        };
        if (isFree && this.isOpen(leg)) return goes;
        first ??= goes;
      }
      if (first) return first;
      some = far;
    }
    // There may be a way to them from where it waits.
    const leg = some.length && here !== rest ? yield* this.sure(() => this.planner.trip(here, rest, this.load, { long: true, fits: (l) => this.mayGo(l) && this.passes(l, null) })) : null;
    return () => {
      if (leg) return void this.starting(leg, rest, () => this.thinks());
      some.forEach(lost);
      this.waits(0);
    };
  }

  /** For as many moments as it takes until a way is known, or that there is none. */
  private *sure(trip: () => Leg | null | undefined): Generator<undefined, Leg | null> {
    for (let leg = trip(); ; leg = trip()) if (leg === undefined) yield; else return leg;
  }

  /** On to where a row begins. A tool that lies on the part stays at work from one row to the next. */
  private comesTo(over: Over, row: Row, goal: Stop, along: Leg, long: boolean): Leg | null | undefined {
    const passes = (leg: Leg) => this.passes(leg, null, along), link = over.link(this.here, row.from);
    if (!link || !passes(link)) return this.planner.trip(this.here, goal, this.load, { swings: true, long, fits: (leg) => this.mayGo(leg) && passes(leg) });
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
    if (here === rest || this.isAside) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = planner.trip(here, rest, load, { long: true, fits: (l) => this.mayGo(l) });
    if (leg === undefined) return;
    if (leg ? !this.starting(leg, rest, () => this.thinks(), { asks: false }) : !this.backs(() => this.thinks())) this.waits(LOOKS);
  }
}
