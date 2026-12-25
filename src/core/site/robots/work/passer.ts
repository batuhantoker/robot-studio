/** Arms that work near each other let each other pass: they take turns, and one that is in the way with nothing to do makes room. */
import { say } from '../../people/jobs/words';
import type { Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { apart } from '../arm/path';
import type { Arm, Leg, Stop } from '../arm/types';
import type { Held } from './held';
import { Mover } from './mover';
import type { Asked, Planner } from './planner';
import { type Room, airOf, meets, reachesIn, roomAt, wayOf } from './room';

/** So often it looks whether the other arm has gone past, and so long until it says that none does (s). */
const LOOKS = 0.2, PATIENT = 12;
/** Whether there could be room is looked at again after so long (s). */
const AGAIN = 4;
/** Further apart than their lengths by this share they never meet. */
const FAR = 1.2;

/** A way it wants to go, `since` a time of the stage. */
interface Wish {
  leg: Leg;
  goal: Stop;
  then: () => void;
  way: Room[];
  since: number;
  /** Another way there that fits, and how many of them it has looked at. */
  other?: Other;
  looked: number;
}

type Other = (fits: NonNullable<Asked['fits']>) => Leg | null | undefined;

let turns = 0;

export abstract class Passer extends Mover {
  private wish: Wish | null = null;
  /** The lower the sooner it goes, from when it wants to do something until that is done; 0 for one that wants nothing. */
  private turn = 0;
  private readonly past = new WeakMap<Leg, { ok: boolean; time: number }>();
  private readonly rooms = new WeakMap<Stop, Room>();

  /** `mates` are the others that work on the stage. */
  constructor(plant: Plant, key: string, arm: Arm, private readonly mates: () => readonly Passer[], q: readonly number[]) {
    super(plant, key, arm, q);
  }

  /** What it says for as long as it waits for another arm. */
  get lets(): Say | null {
    if (!this.wish) return null;
    return this.plant.time - this.wish.since > PATIENT ? say('blocked', 'Can’t get past another robot') : say('waits', 'Lets another robot pass');
  }

  /** Whether its turn comes before that of another. */
  isBefore(other: Passer): boolean {
    return !!this.turn && this.turn < (other.turn || Infinity);
  }

  /** Whether there is no point any more in what it is waiting to do. */
  protected abstract isLate(): boolean;
  /** It lets go again of what it has only just taken; false when it hasn't. */
  protected abstract putsBack(): boolean;

  override moved(arm: Arm): void {
    this.wish = null;
    super.moved(arm);
  }

  /** What is different within its reach may be in its way: it looks for new ones. */
  protected looks(planner: Planner): void {
    [this.planner, this.wish] = [planner, null];
  }

  /** It has done what it wanted, or there is nothing to do: the others come first now. */
  protected rests(): void {
    this.turn = 0;
  }

  /** False for one that can't go now. It `asks` the others to make room and waits until it can, or goes one of the `other` ways. */
  protected starting(leg: Leg, goal: Stop, then: () => void, { asks = true, other }: { asks?: boolean; other?: Other } = {}): boolean {
    if (asks) this.turn ||= ++turns;
    return this.tries({ leg, goal, then, way: this.others().length ? wayOf(this.arm, leg, this.held) : [], since: this.plant.time, other, looked: 0 }, asks);
  }

  protected override goesOn(): void {
    if (this.wish && !this.isLate()) return void this.tries(this.wish);
    if (this.wish) this.wish = null;
    super.goesOn();
  }

  protected hasRoom(stop: Stop): boolean {
    return !meets([roomAt(this.arm, stop.out[0], this.held)], this.others().map((o) => o.room));
  }

  protected isIn(): boolean {
    return this.others().some((o) => reachesIn(this.room, o.room));
  }

  /** Whether the others could make room for all of a way, wherever they are now. */
  protected passes(leg: Leg, held: Held | null): boolean {
    const { arm, past, plant: { time } } = this, was = past.get(leg), others = this.others();
    if (was && time - was.time < AGAIN) return was.ok;
    const way = others.length ? wayOf(arm, leg, held) : [], ok = others.every((o) => o.planner.asides.some((s) => !meets([o.roomIn(s)], way)));
    past.set(leg, { ok, time });
    return ok;
  }

  private roomIn(stop: Stop): Room {
    const { arm, held, rooms } = this, room = held ? roomAt(arm, stop.out[0], held) : (rooms.get(stop) ?? roomAt(arm, stop.out[0], null));
    if (!held) rooms.set(stop, room);
    return room;
  }

  private get room(): Room {
    return roomAt(this.arm, this.q, this.held);
  }

  private tries(wish: Wish, asks = true): boolean {
    const { goal, then, way } = wish, by = this.meeting(way, true), leg = by ? this.another(wish) : wish.leg;
    this.wish = !leg && asks ? wish : null;
    if (leg) this.sets(leg, goal, then);
    else if (asks) {
      this.pause = LOOKS;
      by!.clears(this, way);
    }
    return !!leg;
  }

  /** As long as somebody is in its way it looks whether another one is free, one at a time. */
  private another(wish: Wish): Leg | null | undefined {
    let n = 0;
    const { arm, held } = this, leg = wish.other?.((l) => l !== wish.leg && n++ === wish.looked && !this.meeting(wayOf(arm, l, held), true));
    if (leg === null) wish.looked = n > wish.looked ? wish.looked + 1 : 0;
    return leg;
  }

  /** Those that stand near enough to meet. */
  private others(): Passer[] {
    const { arm: { base: { p: [x, y] } }, planner: { far } } = this;
    return this.mates().filter((o) => !o.isUp && Math.hypot(o.arm.base.p[0] - x, o.arm.base.p[1] - y) < FAR * (far + o.planner.far));
  }

  /** Whoever is in the way now or will be, also on the one they want to go when it is their turn before that. */
  private meeting(way: readonly Room[], inTurn = false): Passer | undefined {
    return this.others().find((o) => {
      const { arm, held, leg, wish, t, room } = o, first = wish && inTurn && o.isBefore(this) ? wish.way : [];
      return meets(way, [...(leg ? wayOf(arm, leg, held, t) : [room]), ...first], airOf(this.room, room));
    });
  }

  /** Another arm wants to go that way. This one stays when it is on its own or at a good, or when its turn is before that. */
  private clears(by: Passer, wanted: readonly Room[]): void {
    const { arm, here, held, load, planner } = this;
    if (this.leg || this.jaws || this.isBefore(by)) return;
    for (const goal of [...planner.asides].sort((a, b) => apart(here, a) - apart(here, b))) {
      if (meets([this.roomIn(goal)], wanted)) continue;
      const leg = planner.trip(here, goal, load, { swings: !held, fits: (l) => !this.meeting(wayOf(arm, l, held)) });
      if (leg === undefined) return;
      if (!leg) continue;
      this.wish = null;
      return this.sets(leg, goal, () => this.thinks());
    }
    // It can't: maybe with its hand empty, or the other one can.
    if (this.putsBack()) this.wish = null;
    else by.turn = ++turns;
  }
}
