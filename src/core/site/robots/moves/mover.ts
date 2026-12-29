/** An arm on its way: from stop to stop with what it holds, slower where somebody is in the way, its jaws opening and closing in between. */
import { applyTransform } from '../../../math/linear/transform';
import type { Good } from '../../goods';
import type { Plant } from '../../run/plant';
import type { Arm, Leg, Stop } from '../arm/types';
import { endOf } from '../arm/upright';
import { Planner } from '../work/planner';
import { type Held, type Load, heldAt, ridesAt } from './held';

/** It slows down for somebody in its way within so long (s), when they are that near to where its tool will be in as long again (s, m). */
const BRAKES = 0.25, SEES = 0.45, AIR = 0.12, TOOL = 0.12;
/** Nobody reaches higher than this (m). */
const HEADS = 1.95;

const toward = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export abstract class Mover {
  /** Its joints, and how far its jaws are open. */
  q: number[];
  gap: number;
  /** What it holds, and the good it has just let go of. */
  held: Held | null = null;
  protected left: Good | null = null;
  protected planner: Planner;
  /** Where it is while it isn't on its way, and where it waits when there is nothing to do. */
  protected here: Stop;
  protected rest: Stop;
  protected leg: Leg | null = null;
  /** So far it has got on its way (s). */
  protected t = 0;
  protected isUp = false;
  /** Until it goes on, from how far open its jaws were to how far they will be. */
  protected pause = 0;
  protected jaws: { from: number; to: number; time: number } | null = null;
  protected goal: Stop | null = null;
  private rate = 1;
  protected then: (() => void) | null = () => this.comes();

  constructor(protected readonly plant: Plant, readonly key: string, public arm: Arm, q: readonly number[]) {
    this.planner = new Planner(plant, arm);
    this.gap = arm.grip.max;
    this.q = [...q];
    this.rest = this.here = { out: [q], lean: 0 };
  }

  /** How much further than its tool each of its cups finds what they are at now (m); nothing while they are at none. */
  get cups(): readonly number[] | undefined {
    return undefined;
  }

  /** From wherever its joints are to where it begins its work. */
  protected abstract comes(): void;
  /** What it does next when nothing was said. */
  protected abstract thinks(): void;
  /** It has got to where it was going. */
  protected abstract arrives(): void;
  /** On its way to `goal` as soon as that is free. */
  protected abstract starting(leg: Leg, goal: Stop, then: () => void): void;
  /** Whether there is room for it to begin like this. */
  protected abstract hasRoom(stop: Stop): boolean;
  /** Whether it reaches into another arm, which no way leads out of. */
  protected abstract isIn(): boolean;
  /** Whether a way is one for it, whoever else is there. */
  protected mayGo(_leg: Leg): boolean {
    return true;
  }

  /** Where it will be in so many seconds. */
  ahead(dt: number): number[] {
    return this.leg && !this.isUp ? this.leg.at(Math.min(this.t + dt * this.rate, this.leg.time)) : this.q;
  }

  /** Carried about with what it holds: it keeps still until it has `moved`. */
  lifted(): void {
    this.isUp = true;
    this.carries();
  }

  /** Put down somewhere else, with what it holds. */
  moved(arm: Arm): void {
    Object.assign(this, { arm, isUp: false });
    this.planner = new Planner(this.plant, arm);
    this.halts();
    this.carries();
  }

  /** Whatever it was about, it begins from where it is, with its jaws open unless they hold something. */
  protected halts(): void {
    Object.assign(this, { leg: null, goal: null, pause: 0, jaws: null, then: () => this.comes(), gap: this.held ? this.gap : this.arm.grip.max });
  }

  step(dt: number): void {
    if (this.isUp) return;
    this.planner.begins();
    if (this.leg) return this.goes(dt, this.leg);
    if (this.pause > 0) {
      this.pause = Math.max(0, this.pause - dt);
      if (this.jaws) this.gap = this.jaws.to + (this.jaws.from - this.jaws.to) * (this.pause / this.jaws.time);
      if (this.pause > 0) return;
      this.jaws = null;
    }
    this.goesOn();
  }

  /** What goes along with it from here. */
  protected get load(): Load {
    const { held, gap, left } = this;
    return held ? { held, gap: held.hold.gap } : { gap, at: [left] };
  }

  protected goesOn(): void {
    const { then } = this;
    this.then = null;
    if (then) then();
    else this.thinks();
  }

  protected sets(leg: Leg, goal: Stop, then: () => void): void {
    Object.assign(this, { leg, goal, then, t: 0, rate: 1, pause: 0 });
  }

  protected waits(seconds: number, then: (() => void) | null = null, to?: number): void {
    Object.assign(this, { pause: seconds, then, jaws: to === undefined ? null : { from: this.gap, to, time: seconds } });
  }

  /** Out of the spot it is at; false when it is out already. */
  protected backs(then: () => void): boolean {
    const { here } = this;
    if (here.out.length > 1) this.starting(this.planner.leave(here), { ...here, out: [here.out.at(-1)!] }, then);
    return here.out.length > 1;
  }

  private goes(dt: number, leg: Leg): void {
    this.rate = toward(this.rate, this.isFree() ? 1 : 0, dt / BRAKES);
    this.t = Math.min(this.t + dt * this.rate, leg.time);
    this.q = leg.at(this.t);
    this.carries();
    if (this.t < leg.time) return;
    [this.leg, this.here, this.goal] = [null, this.goal!, null];
    this.arrives();
  }

  protected carries(): void {
    const { arm, q, held } = this;
    if (held) held.good.at = held.fixed ? ridesAt(arm, q, held.fixed) : heldAt(arm, q, held.hold);
  }

  /** Whether nobody is where its tool, or what that holds, will be in a moment. */
  private isFree(): boolean {
    const { arm, plant, held } = this, [x, y, z] = applyTransform(arm.base, endOf(arm, this.ahead(SEES)).p), half = held?.fixed ? Math.hypot(...held.good.size) / 2 : 0, wide = half || (held ? Math.hypot(held.good.size[0], held.good.size[1]) / 2 : TOOL);
    if (z - (half || (held?.hold.at[2] ?? 0)) > HEADS) return true;
    return !plant.bodies().some((b) => plant.layout.items.has(b.id) && Math.hypot(b.x - x, b.y - y) < b.r + wide + AIR);
  }
}
