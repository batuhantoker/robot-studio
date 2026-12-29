/** A site at work: its goods, what every item remembers, and the clock they all run on. */
import { rng } from '../../math/random/rng';
import { into } from '../frames';
import { type Good, type GoodId, type Like, inStore, newGood } from '../goods';
import { type Layout, layout, runningOrder } from '../layout';
import { posted } from '../parcels/labels';
import { Team } from '../robots/team';
import type { Pose, Site, Spot } from '../types';
import { type Body, MOST, type Order, type Say } from './behaviour';
import { Tally } from './counts/tally';
import { Turn } from './turn';

const isThere = (a: Spot, b: Spot): boolean => a.x === b.x && a.y === b.y && a.yaw === b.yaw;

export class Plant {
  /** Seconds since the start, and how many the step being made covers; 0 between steps. */
  time = 0;
  dt = 0;
  layout: Layout;
  /** The robots on the floor, as the stage has them now. */
  robots: readonly Body[] = [];
  readonly goods = new Map<string, Good>();
  readonly tally = new Tally(this);
  /** The robots that work here. */
  readonly team = new Team(this);
  chance: () => number;
  /** Goes up with every good that changes hands. */
  moves = 0;
  private readonly turns = new Map<string, Turn>();
  private readonly carried = new Map<string, Good[]>();
  private order: string[] = [];
  private made = 0;

  constructor(site: Site, private readonly seed = 1) {
    this.chance = rng(seed);
    this.layout = layout({ ...site, items: [] });
    this.refit(site);
  }

  /** Go on with the site as it is now: what is as it was carries on from where it is. Another site starts from the beginning. */
  refit(site: Site): void {
    if (site.id !== this.layout.site.id) {
      this.clear();
      this.team.clear();
    }
    this.layout = layout(site);
    this.order = runningOrder(this.layout);
    this.tally.refit();
    for (const id of [...this.turns.keys()]) if (!this.layout.items.has(id)) this.forget(id);
    const changed: Turn[] = [];
    for (const [id, placed] of this.layout.items) {
      const was = this.turns.get(id), { kind, it } = placed, alike = was?.placed.kind === kind, same = alike && JSON.stringify(was.it) === JSON.stringify(it);
      if (!alike || !(same || (kind.runs ? kind.runs.adapt : !kind.stock))) {
        this.begin(id);
        continue;
      }
      const turn = new Turn(this, id, placed, was.m);
      this.turns.set(id, turn);
      if (!same) changed.push(turn);
      if (!isThere(was.at, placed.item.at)) kind.runs?.moved?.(turn);
    }
    // Once all of them are there to be asked.
    for (const turn of changed) turn.adapt();
    this.team.refit();
  }

  /** Everything from the beginning. */
  restart(): void {
    this.clear();
    this.tally.refit();
    for (const id of this.layout.items.keys()) this.begin(id);
    this.team.restart();
  }

  advance(seconds: number): void {
    const steps = Math.ceil(seconds / MOST - 1e-9);
    for (let i = 0; i < steps; i++) {
      this.dt = seconds / steps;
      this.time += this.dt;
      for (const id of this.order) this.turns.get(id)!.step();
      this.team.step(this.dt);
      this.tally.step(this.dt);
    }
    this.dt = 0;
  }

  turn(item: string): Turn | undefined {
    return this.turns.get(item);
  }

  memory(item: string): unknown {
    return this.turns.get(item)?.m;
  }

  /** An item, or a robot by its key; null for what has nothing to say. */
  says(id: string): Say | null {
    const t = this.turns.get(id);
    return t ? t.runs?.says(t.m, t.it) ?? null : this.team.says(id);
  }

  orders(item: string): Order[] {
    const t = this.turns.get(item);
    return t?.runs?.orders?.(t.m, t.it) ?? [];
  }

  tell(item: string, order: string): void {
    const t = this.turns.get(item);
    t?.runs?.told?.(t, order);
  }

  /** The goods an item carries, or a robot by its key; those on the bare floor for ''. */
  on(who: string): Good[] {
    return [...(this.carried.get(who) ?? [])];
  }

  /** Everyone on the floor: people and robots. */
  bodies(): Body[] {
    return [...[...this.turns.values()].flatMap((t) => t.rounds), ...this.robots];
  }

  /** Whether a good can be taken: nobody holds it, and what it lies on lets it go. */
  free(good: Good): boolean {
    return !good.by && (!good.on || !!this.turns.get(good.on)?.frees(good));
  }

  /** Into the hands of a person, an item, or of a robot, `by` its key; false when it can't be taken. */
  take(good: Good, person: string | null, by: string | null = null): boolean {
    if (!this.free(good)) return false;
    this.move(good, person, by);
    return true;
  }

  /** Where a good would come to lie on an item if it were set down there now, on the stage, the best place first. */
  places(good: Good, item: string): Pose[] {
    return this.turns.get(item)?.nestsFor(good) ?? [];
  }

  /** Out of the hands of whoever has it, on an item at `at` on the stage; false when it can't lie there, and nothing has changed. */
  put(good: Good, item: string, at: Pose): boolean {
    return this.turns.get(item)?.receive(good, at) ?? false;
  }

  make(what: GoodId, on: string, at: Pose, like?: Like): Good {
    const good = posted(newGood(what, `${what}-${++this.made}`), this.layout, this.chance, like);
    this.goods.set(good.id, good);
    this.move(good, on);
    if (this.dt) this.tally.made(good);
    good.at = at;
    return good;
  }

  drop(good: Good): void {
    this.tally.gone(good, this.dt > 0);
    this.move(good, null);
    this.carried.set('', this.on('').filter((g) => g !== good));
    this.goods.delete(good.id);
  }

  /** Every change of hands goes through here; the good itself stays where it is on the stage. */
  move(good: Good, on: string | null, by: string | null = null): void {
    this.moves++;
    const at = this.poseOf(good), to = on ? this.layout.items.get(on) : null, was = good.on ?? good.by ?? '', who = on ?? by ?? '';
    if (who) this.tally.passes(good, on, by);
    this.carried.set(was, this.on(was).filter((g) => g !== good));
    this.carried.set(who, [...this.on(who), good]);
    [good.on, good.by] = [on, by];
    good.at = to ? into(to.item.at, at) : at;
  }

  /** Where a good is on the stage; one in a robot's hand is wherever that is. */
  poseOf(good: Good): Pose {
    return (good.on && this.turns.get(good.on)?.onStage(good)) || good.at;
  }

  private clear(): void {
    [this.time, this.made] = [0, 0];
    this.chance = rng(this.seed);
    for (const kept of [this.goods, this.carried, this.turns, this.tally]) kept.clear();
    this.moves++;
  }

  private begin(id: string): void {
    const placed = this.layout.items.get(id)!, { kind, it } = placed, turn = new Turn(this, id, placed, kind.runs?.start(it));
    this.empty(id);
    this.turns.set(id, turn);
    for (const { what, at, done, like } of (kind.first ?? kind.stock)?.(it, placed.item.at) ?? []) {
      const good = inStore(this.make(what, id, at, like), done);
      kind.runs?.laid?.(turn, good);
    }
  }

  private forget(id: string): void {
    this.empty(id);
    this.turns.delete(id);
  }

  private empty(id: string): void {
    for (const g of this.on(id)) this.drop(g);
  }
}
