/** Arms that work near each other let each other pass: they take turns, and one that is in the way with nothing to do makes room. */
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { apart } from '../arm/path';
import type { Arm, Leg, Stop } from '../arm/types';
import type { Asked, Planner } from '../work/planner';
import { Neighbour } from './neighbour';
import { type Room, airOf, meets, wayOf } from './room';

/** So often it looks whether the other arm has gone past; and once that stands still for so long it says that none does, and leaves what it can leave (s). */
const LOOKS = 0.2, PATIENT = 12, TIRED = 30;
/** Others have kept clear of a way that it said it would go next, but for so much (m). */
const KEPT = 0.03;

/** A way it wants to go, and since when whoever is in its way stands still there. */
interface Wish {
  leg: Leg;
  goal: Stop;
  then: () => void;
  way: Room[];
  still: number;
  /** What it does instead when nobody makes room. */
  gives?: () => void;
  /** Where it goes from there, which has to be free as well. */
  next?: Leg;
  /** Another way there that fits, and how many of them it has looked at. */
  other?: Other;
  looked: number;
}

type Other = (fits: NonNullable<Asked['fits']>) => Leg | null | undefined;

/** Somebody who wants to go past it that way, and the places where it could make room that it hasn't thought about yet. */
interface Request {
  by: Passer;
  way: readonly Room[];
  goals: Stop[];
  /** Where it would get to if that one weren't in its way. */
  later?: { leg: Leg; goal: Stop };
}

const BY_HAND = say('waits', 'Steered by hand');

let turns = 0;

export abstract class Passer extends Neighbour {
  private wish: Wish | null = null;
  private asked: Request | null = null;
  /** The lower the sooner it goes, from when it wants to do something until that is done; 0 for one that wants nothing. */
  private turn = 0;
  /** The way that comes after the one it is on. */
  private next: Leg | null = null;
  /** For whom it has made room. */
  private aside: Passer | null = null;

  constructor(plant: Plant, key: string, arm: Arm, mates: () => readonly Passer[], q?: readonly number[]) {
    super(plant, key, arm, mates, q);
  }

  protected override others(): Passer[] {
    return super.others() as Passer[];
  }

  /** What it says for as long as it waits for another arm. */
  get lets(): Say | null {
    if (this.isLed) return BY_HAND;
    if (!this.wish) return null;
    return this.plant.time - this.wish.still > PATIENT ? say('blocked', 'Can’t get past another robot') : say('waits', 'Lets another robot pass');
  }

  /** Whether its turn comes before that of another. */
  isBefore(other: Passer): boolean {
    return !!this.turn && this.turn < (other.turn || Infinity);
  }

  /** Whether there is no point any more in what it is waiting to do, and the way it would go for that. */
  protected abstract isLate(leg: Leg): boolean;
  /** It lets go again of what it has only just taken; false when it hasn't. */
  protected abstract putsBack(): boolean;

  protected override halts(): void {
    this.wish = this.next = null;
    super.halts();
  }

  override led(q: readonly number[]): void {
    this.rests();
    super.led(q);
  }

  /** What is different within its reach may be in its way: it looks for new ones. */
  protected looks(planner: Planner): void {
    [this.planner, this.wish, this.next] = [planner, null, null];
  }

  /** It has done what it wanted, or there is nothing to do: the others come first now. */
  protected rests(): void {
    this.turn = 0;
  }

  /** False for one that can't go now. It `asks` the others to make room and waits until it can, or goes one of the `other` ways; and it keeps the `next` one free from now on. */
  protected starting(leg: Leg, goal: Stop, then: () => void, { asks = true, other, next, gives }: { asks?: boolean; other?: Other; next?: Leg; gives?: () => void } = {}): boolean {
    if (asks) this.turn ||= ++turns;
    return this.tries({ leg, goal, then, way: this.others().length ? this.rooms(leg, next) : [], still: this.plant.time, next, other, looked: 0, gives }, asks);
  }

  override step(dt: number): void {
    super.step(dt);
    if (this.asked && !this.isLed) this.clears(this.asked);
  }

  protected override goesOn(): void {
    const { wish } = this, isTired = !!wish?.gives && this.plant.time - wish.still > TIRED;
    if (wish && !isTired && !this.isLate(wish.leg)) return void this.tries(wish);
    if (isTired) wish.gives!();
    if (wish) this.wish = this.next = null;
    super.goesOn();
  }

  /** Whether it would only be in the way again if it went back to where it waits. */
  protected get isAside(): boolean {
    return this.aside?.says.state === 'works' && this.others().includes(this.aside);
  }

  /** Whether nobody is in the way now, nor will be. */
  protected isOpen(leg: Leg): boolean {
    return !this.others().length || !this.meeting(this.rooms(leg), true);
  }

  private tries(wish: Wish, asks = true): boolean {
    const { goal, then, way } = wish, by = this.meeting(way, true, wish.leg === this.next ? KEPT : 0), leg = by ? this.another(wish) : wish.leg;
    this.wish = !leg && asks ? wish : null;
    if (leg) {
      this.next = wish.next ?? null;
      this.sets(leg, goal, then);
    }
    else if (asks) {
      this.pause = LOOKS;
      if (by!.leg || by!.isLed) wish.still = this.plant.time;
      by!.asks(this, way);
    }
    return !!leg;
  }

  /** As long as somebody is in its way it looks whether another one is free, one at a time. */
  private another(wish: Wish): Leg | null | undefined {
    let n = 0;
    const leg = wish.other?.((l) => l !== wish.leg && n++ === wish.looked && !this.meeting(this.rooms(l, wish.next), true));
    if (leg === null) wish.looked = n > wish.looked ? wish.looked + 1 : 0;
    return leg;
  }

  /** Whoever is in the way now or will be, also on the one they want to go when it is their turn before that. */
  private meeting(way: readonly Room[], inTurn = false, less = 0): Passer | undefined {
    return this.others().find((o) => {
      const { leg, next, wish, t, room } = o, first = wish && inTurn && o.isBefore(this) ? wish.way : [];
      return meets(way, [...o.rooms(leg, next, t), ...first], airOf(this.room, room) - less);
    });
  }

  /** Another arm wants to go that way. This one stays when it is on its own or at a good, or when its turn is before that. */
  private asks(by: Passer, way: readonly Room[]): void {
    const { here, asides } = this;
    if (this.leg || this.jaws || this.isBefore(by) || this.asked?.way === way) return;
    this.asked = { by, way, goals: [...asides].sort((a, b) => apart(here, a) - apart(here, b)) };
  }

  /** It thinks about where to make room, for as many moments as that takes. */
  private clears(asked: Request): void {
    const { arm, here, held, load, planner } = this, { by, way, goals } = asked, isFree = (l: Leg): boolean => {
      const who = this.mayGo(l) ? this.meeting(wayOf(arm, l, held)) : null;
      if (who === by && !asked.later && this.passes(l, held)) asked.later = { leg: l, goal: goals[0] };
      return who === undefined;
    };
    if (this.leg || this.jaws || this.isUp || by.wish?.way !== way || this.isBefore(by)) return void (this.asked = null);
    for (; goals.length; goals.shift()) {
      const [goal] = goals;
      if (meets([this.roomIn(goal)], way)) continue;
      const leg = planner.trip(here, goal, load, { swings: !held || !!held.fixed, fits: isFree });
      if (leg === undefined) return;
      if (!leg) continue;
      this.asked = this.wish = this.next = null;
      this.aside = by;
      return this.sets(leg, goal, () => this.thinks());
    }
    this.asked = null;
    // It can't: maybe with its hand empty, or once the other one has made room.
    if (this.putsBack()) return void (this.wish = null);
    if (asked.later && !this.wish) {
      this.aside = by;
      this.starting(asked.later.leg, asked.later.goal, () => this.thinks());
    }
    by.turn = ++turns;
  }
}
