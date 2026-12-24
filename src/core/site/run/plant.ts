/** A site at work: its goods, what every item remembers, and the clock they all run on. */
import { rng } from '../../math/random/rng';
import { into } from '../frames';
import type { Good, GoodId } from '../goods';
import { type Layout, layout, runningOrder } from '../layout';
import type { Pose, Site } from '../types';
import { type Body, MOST, type Order, type Say } from './behaviour';
import { Turn, newGood } from './turn';

export class Plant {
  /** Seconds since the start, and how many the step being made covers. */
  time = 0;
  dt = 0;
  layout: Layout;
  /** The robots on the floor, as the stage has them now. */
  robots: readonly Body[] = [];
  readonly goods = new Map<string, Good>();
  chance: () => number;
  private readonly turns = new Map<string, Turn>();
  private readonly carried = new Map<string, Good[]>();
  private order: string[] = [];
  private made = 0;

  constructor(site: Site, private readonly seed = 1) {
    this.chance = rng(seed);
    this.layout = layout({ ...site, items: [] });
    this.refit(site);
  }

  /** Go on with the site as it is now: what is as it was carries on from where it is. */
  refit(site: Site): void {
    this.layout = layout(site);
    this.order = runningOrder(this.layout);
    for (const id of this.turns.keys()) if (!this.layout.items.has(id)) this.forget(id);
    for (const [id, placed] of this.layout.items) {
      const was = this.turns.get(id), { runs } = placed.kind;
      const same = was && was.placed.kind === placed.kind && JSON.stringify(was.it) === JSON.stringify(placed.it);
      if (same) this.turns.set(id, new Turn(this, id, placed, was.m));
      else if (was && runs?.adapt) this.turns.set(id, new Turn(this, id, placed, runs.adapt(was.m, placed.it)));
      else this.begin(id);
    }
  }

  /** Everything from the beginning. */
  restart(): void {
    this.time = 0;
    this.chance = rng(this.seed);
    this.goods.clear();
    this.carried.clear();
    for (const id of this.layout.items.keys()) this.begin(id);
  }

  advance(seconds: number): void {
    const steps = Math.ceil(seconds / MOST - 1e-9);
    for (let i = 0; i < steps; i++) {
      this.dt = seconds / steps;
      this.time += this.dt;
      for (const id of this.order) {
        const turn = this.turns.get(id)!;
        turn.runs?.step(turn);
      }
    }
  }

  turn(item: string): Turn | undefined {
    return this.turns.get(item);
  }

  memory(item: string): unknown {
    return this.turns.get(item)?.m;
  }

  says(item: string): Say | null {
    const t = this.turns.get(item);
    return t?.runs ? t.runs.says(t.m, t.it) : null;
  }

  orders(item: string): Order[] {
    const t = this.turns.get(item);
    return t?.runs?.orders?.(t.m, t.it) ?? [];
  }

  tell(item: string, order: string): void {
    const t = this.turns.get(item);
    t?.runs?.told?.(t, order);
  }

  /** The goods an item carries. */
  on(item: string): Good[] {
    return [...(this.carried.get(item) ?? [])];
  }

  /** Everyone on the floor: people and robots. */
  bodies(): Body[] {
    return [...[...this.turns.values()].map((t) => t.body()).filter((b) => b !== null), ...this.robots];
  }

  make(what: GoodId, on: string, at: Pose): Good {
    const good = newGood(`${what}-${++this.made}`, what);
    this.goods.set(good.id, good);
    this.move(good, on);
    good.at = at;
    return good;
  }

  drop(good: Good): void {
    this.move(good, null);
    this.goods.delete(good.id);
  }

  /** Every change of hands goes through here; the good itself stays where it is on the stage. */
  move(good: Good, on: string | null, by: string | null = null): void {
    const at = this.poseOf(good), to = on ? this.layout.items.get(on) : null;
    if (good.on) this.carried.set(good.on, this.on(good.on).filter((g) => g !== good));
    if (on) this.carried.set(on, [...this.on(on), good]);
    [good.on, good.by] = [on, by];
    good.at = to ? into(to.item.at, at) : at;
  }

  /** Where a good is on the stage; one in a robot's hand is wherever that is. */
  poseOf(good: Good): Pose {
    return (good.on && this.turns.get(good.on)?.onStage(good)) || good.at;
  }

  private begin(id: string): void {
    const placed = this.layout.items.get(id)!, { kind, it } = placed;
    this.empty(id);
    this.turns.set(id, new Turn(this, id, placed, kind.runs?.start(it)));
    for (const { what, at } of kind.stock?.(it) ?? []) this.make(what, id, at);
  }

  private forget(id: string): void {
    this.empty(id);
    this.turns.delete(id);
  }

  private empty(id: string): void {
    for (const g of this.on(id)) this.drop(g);
  }
}
