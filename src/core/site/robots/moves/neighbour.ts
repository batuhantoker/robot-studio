/** An arm among others: who is near enough to meet it, the room it takes up, and whether they could make room for it. */
import type { Plant } from '../../run/plant';
import type { Arm, Leg, Poses, Stop } from '../arm/types';
import type { Held } from './held';
import { Led } from './led';
import { type Room, Yields, meets, reachesIn, roomAt, wayOf } from './room';

/** Whether there could be room is looked at again after so long (s). */
const AGAIN = 4;
/** Further apart than their lengths by this share they never meet. */
const FAR = 1.2;

/** Whether two arms that reach so far (m) stand near enough to meet. */
export const canMeet = ({ base: { p: [x, y] } }: Pick<Arm, 'base'>, far: number, { base: { p: [u, v] } }: Pick<Arm, 'base'>, other: number): boolean => Math.hypot(u - x, v - y) < FAR * (far + other);

export abstract class Neighbour extends Led {
  private readonly past = new WeakMap<Leg, { ok: boolean; time: number }>();
  private readonly spots = new WeakMap<Stop, Room>();
  /** All of its asides, for as long as they are the same. */
  private yields: { of: readonly Stop[]; held: Held | null; all: Yields } | null = null;

  /** `mates` are the others that work on the stage. */
  constructor(plant: Plant, key: string, arm: Arm, private readonly mates: () => readonly Neighbour[], q?: readonly number[]) {
    super(plant, key, arm, q);
  }

  /** Where it could go to make room for others. */
  protected get asides(): readonly Stop[] {
    return this.planner.asides;
  }

  /** Those that stand near enough to meet. */
  protected others(): Neighbour[] {
    const { arm, planner: { far } } = this;
    return this.mates().filter((o) => !o.isUp && canMeet(arm, far, o.arm, o.planner.far));
  }

  /** Who they are, and where: another text once that has changed. */
  protected get near(): string {
    return this.others().map(({ key, arm: { base: { R, p } } }) => [key, ...p, R[0], R[1]].join()).join(' ');
  }

  protected get room(): Room {
    return roomAt(this.arm, this.q, this.held);
  }

  protected roomIn(stop: Stop): Room {
    const { arm, held, spots } = this, room = held ? roomAt(arm, stop.out[0], held) : (spots.get(stop) ?? roomAt(arm, stop.out[0], null));
    if (!held) spots.set(stop, room);
    return room;
  }

  protected hasRoom(stop: Stop): boolean {
    return !meets([roomAt(this.arm, stop.out[0], this.held)], this.others().map((o) => o.room));
  }

  protected isIn(): boolean {
    return this.others().some((o) => reachesIn(this.room, o.room));
  }

  /** All the room it takes up on a way, or as it stands without one, and on the way after that. */
  protected rooms(leg: Leg | null, next?: Leg | null, t = 0): Room[] {
    const { arm, held } = this;
    return [...(leg ? wayOf(arm, leg, held, t) : [this.room]), ...(next ? wayOf(arm, next, held) : [])];
  }

  /** Whether the others could make room for all of a way and the one after it, wherever they are now. */
  protected passes(leg: Leg, held: Held | null, next?: Leg): boolean {
    const { arm, past, plant: { time } } = this, was = past.get(leg), others = this.others();
    if (was && time - was.time < AGAIN) return was.ok;
    const way = others.length ? [leg, ...(next ? [next] : [])].flatMap((l) => wayOf(arm, l, held)) : [], ok = others.every((o) => o.canYield(way));
    past.set(leg, { ok, time });
    return ok;
  }

  /** The same for some poses with nothing in its hand. */
  protected passesIn(poses: Poses): boolean {
    const others = this.others(), way = others.length ? poses.map((q) => roomAt(this.arm, q, null)) : [];
    return others.every((o) => o.canYield(way));
  }

  private canYield(way: readonly Room[]): boolean {
    const { asides: of, held, yields } = this, now = yields?.of === of && yields.held === held ? yields : { of, held, all: new Yields(of.map((s) => this.roomIn(s))) };
    this.yields = now;
    return now.all.isOpen(way);
  }
}
