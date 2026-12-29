/** A robot at work: it goes to a good, takes it, brings it where it belongs and lets go of it, over and over. */
import type { Good } from '../../goods';
import { end } from '../../layout';
import { nameOf, placeOf, say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import type { Pose } from '../../types';
import type { Arm } from '../arm/types';
import type { JobSet } from '../fields';
import { Passer } from '../moves/passer';
import { type Errand, alike, choose, isCrowded, spots } from './errand';
import { type Asked, Planner } from './planner';
import { nextOn } from './ways';
import { noWay, unreached } from './why';

/** Its jaws take this long to close on a good and to let go of it, and it looks about for something to do so often, or where something is wrong (s). */
const GRIPS = 0.4, OPENS = 0.3, LOOKS = 0.2, STUCK = 1;
/** What has just come to rest is for whoever has waited longer, for so long (s). */
const FIRST = 0.8;
/** So often it waits for room at the same place before it looks for another, and so long it looks for a way before it says that there is none (s). */
const TRIES = 5, PATIENT = 8;

export class Worker extends Passer {
  says: Say = say('waits', 'Looks for something to do');
  /** The good it is on the way to, and where that lies. */
  wants: Good | null = null;
  private lies: Pose | null = null;
  /** What it did last to get something. */
  private took: Errand | null = null;
  /** A machine it has filled, which it starts once its arm is out. */
  private starts = '';
  /** Since when it has found no way, and why not. */
  private shut = Infinity;
  private failed: Say | null = null;
  /** Since when it has had nothing to do. */
  private idle = 0;
  private readonly lain = new Map<string, { at: Pose; time: number }>();

  /** `team` are the others that carry things, `mates` all others that work on the stage. */
  constructor(plant: Plant, key: string, public set: JobSet, arm: Arm, private readonly team: () => readonly Worker[], mates: () => readonly Passer[], q: readonly number[] = arm.ready) {
    super(plant, key, arm, mates, q);
  }

  /** The stage has changed: it goes on, and looks for new ways if something is different within its reach. */
  refit(set: JobSet): void {
    const planner = new Planner(this.plant, this.arm), isNear = planner.stands !== this.planner.stands;
    if (isNear || (['from', 'at', 'to'] as const).some((id) => set[id] !== this.set[id])) this.shut = Infinity;
    if (isNear) this.looks(planner);
    this.set = set;
  }

  override moved(arm: Arm): void {
    [this.wants, this.shut] = [null, Infinity];
    super.moved(arm);
  }

  /** It is taken off its work, or needs an empty hand: what it holds goes back where it can lie, or off the stage. */
  ends(): void {
    const { plant, held } = this;
    if (held && ![this.set.from, this.set.to].some((id) => plant.places(held.good, id).some((p) => plant.put(held.good, id, p)))) plant.drop(held.good);
    this.held = null;
  }

  protected arrives(): void {
    if (this.held) return;
    if (this.starts) this.plant.tell(this.starts, 'start');
    this.starts = '';
  }

  protected thinks(): void {
    if (this.held) return this.brings();
    const { plant, set, planner, here, left, stateOf } = this, next = choose({ plant, set, planner, here, left, stateOf, passes: (leg, held) => this.passes(leg, held) });
    if (this.lain.size > 200) this.lain.clear();
    if (!next) return;
    if (!('good' in next)) return this.idles(next);
    [this.wants, this.lies, this.gap] = [next.good, next.lies, Math.max(this.gap, next.hold.open)];
    this.works(next.text);
    this.starting(next.go, next.pick, () => this.takes(next), { other: (fits) => planner.trip(here, next.pick, { gap: next.hold.open, at: [next.good, left] }, { fits, swings: true }) });
  }

  private works(text: string): void {
    [this.says, this.shut] = [say('works', text), Infinity];
  }

  /** Why it doesn't get on. When somebody else took what it found no way for, it doesn't just wait for the next. */
  private stops(why: Say): void {
    const { time } = this.plant;
    if (why.passing) [this.shut, this.failed] = [Math.min(this.shut, time), why];
    else if (why.state === 'blocked') this.shut = Infinity;
    const isNew = time - this.shut < PATIENT;
    this.says = why.passing && isNew ? say('waits', 'Looks for a way') : this.shut < Infinity && !isNew ? this.failed! : why;
  }

  private stateOf = (good: Good): 'lies' | 'rides' | 'taken' => {
    const { plant } = this, at = plant.poseOf(good), was = this.lain.get(good.id), lies = !!was && alike(was.at, at), wait = LOOKS / 2 + (this.team().some((o) => o.comesFirst(this, good)) ? FIRST : 0);
    if (!lies) this.lain.set(good.id, { at: { ...at }, time: plant.time });
    return this.team().some((o) => o.wants === good && o.isBefore(this)) ? 'taken' : lies && plant.time - was.time > wait ? 'lies' : 'rides';
  };

  /** Whether it has waited longer than another for what comes there, and gets at it as far as it knows. */
  private comesFirst(other: Worker, { on }: Good): boolean {
    return !this.held && !this.wants && this.shut === Infinity && this.set.from === on && this.idle < other.idle;
  }

  /** What it came for has moved on, or somebody else has it. */
  protected isLate(): boolean {
    const { plant, wants, lies } = this;
    return !!wants && (!plant.free(wants) || !alike(plant.poseOf(wants), lies!));
  }

  /** Nothing to do: it waits over the place it takes things from. */
  private idles(why: Say): void {
    this.wants = null;
    this.stops(why);
    if (!why.coming) this.rests();
    if (this.here === this.rest) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = this.planner.trip(this.here, this.rest, this.load);
    if (leg === undefined) return;
    // It is in nobody's way where it is, or it would have been asked to go.
    if (leg ? !this.starting(leg, this.rest, () => this.thinks(), { asks: false }) : !this.backs(() => this.thinks())) this.waits(LOOKS);
  }

  protected putsBack(): boolean {
    const { held, here, plant, took } = this;
    if (!held || here !== took?.pick || !plant.put(held.good, took.from, took.lies)) return false;
    [this.held, this.left] = [null, held.good];
    this.waits(OPENS, null, held.hold.open);
    return true;
  }

  private takes(e: Errand): void {
    const { plant } = this, late = this.isLate();
    this.wants = null;
    const over = e.pick.out.at(-1)!;
    // Where a truck brings a full pallet next, it waits above that.
    if (!this.arm.touches(over, nextOn(plant.layout, e.from), this.gap)) this.rest = { out: [over], lean: e.pick.lean };
    if (late) return this.thinks();
    this.waits(GRIPS, () => {
      if (!plant.take(e.good, null, this.key)) return this.waits(OPENS, null, e.hold.open);
      [this.held, this.left, this.took] = [{ good: e.good, hold: e.hold }, null, e];
      this.brings(e);
    }, e.hold.gap);
  }

  /** What it holds to where it was meant to go, or to the next best place there. */
  private brings(e?: Errand): void {
    const { plant, planner, held, here, set } = this, { layout } = plant, { good, hold } = held!;
    const machine = layout.items.has(set.at) && !good.done.length ? set.at : '', to = e?.to ?? (machine || set.to), name = nameOf(layout, to), again = () => this.waits(0, () => this.brings(e));
    if (!layout.items.has(to)) return this.holdsOn(say('blocked', 'Has nowhere to put what it holds'));
    const planned = e && plant.places(good, to).find((p) => alike(p, e.at)), all = planned ? [planned] : spots({ plant, planner }, good, to);
    let gets = false, passes = true;
    for (const at of all) {
      const puts = planned ? [e!.put] : planner.stops(to, at, held!, true);
      if (!puts) return again();
      gets ||= puts.length > 0;
      for (const put of puts) {
        const other = (fits?: Asked['fits']) => planner.trip(here, put, { held, gap: hold.gap }, { fits, rests: this.isFed(to) }), leg = other((l) => { const ok = this.passes(l, held); passes &&= ok; return ok; });
        if (leg === undefined) return again();
        if (!leg) continue;
        this.works(e?.text ?? `Brings it to ${name}`);
        return void this.starting(leg, put, () => this.lays(to, at, 0), { other });
      }
    }
    if (planned) return this.brings();
    const isShort = !gets && all.length > 0 && isCrowded({ plant, planner }, held!, to);
    if (isShort === undefined) return again();
    this.holdsOn(gets ? noWay(`Finds no way to ${name}`, passes) : all.length && !isShort ? unreached({ plant, planner }, to) : plant.says(to)?.state === 'blocked' ? say('blocked', `${name} is full`) : say('waits', `Waits for room ${placeOf(layout, to)}`));
  }

  /** Whether goods come along there that it can't foresee. */
  private isFed(id: string): boolean {
    const { items, from } = this.plant.layout, there = items.get(id);
    return there?.kind.group === 'belts' && there.ports.some((p) => p.way === 'in' && from.has(end(id, p.id)));
  }

  /** It can't put down what it holds: it gets out of the way and tries again. */
  private holdsOn(why: Say): void {
    this.stops(why);
    if (!this.backs(() => this.brings())) this.waits(LOOKS, () => this.brings());
  }

  private lays(to: string, at: Pose, tries: number): void {
    const { plant, held } = this, { good, hold } = held!;
    if (!plant.put(good, to, at)) {
      this.says = say('waits', `Waits for room ${placeOf(plant.layout, to)}`);
      return tries > TRIES ? this.brings() : this.waits(LOOKS, () => this.lays(to, at, tries + 1));
    }
    [this.held, this.left, this.idle] = [null, good, plant.time];
    this.rests();
    // By the time its jaws are open it knows which of them lie still.
    for (const id of [this.set.from, this.set.at]) for (const next of plant.on(id)) this.stateOf(next);
    if (plant.layout.items.get(to)?.kind.group === 'machines') this.starts = to;
    this.waits(OPENS, null, hold.open);
  }
}
