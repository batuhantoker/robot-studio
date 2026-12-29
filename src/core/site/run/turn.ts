/** One item's turn in a step: what it sees of itself, of its goods and of the rest of the site. */
import { into, out, turned } from '../frames';
import { type Good, type GoodId, type Like, lengthAlong } from '../goods';
import type { Made, Solid } from '../kind';
import { type Placed, end } from '../layout';
import type { Stroke } from '../surface/coat';
import type { Pose, Spot } from '../types';
import type { Around, Behaviour, Body, Mate, Now, Say } from './behaviour';
import { SLIP, layAgain, layFlat, rows } from './lay';
import type { Plant } from './plant';
import { bodiesOf, solidsNow } from './shape';

export class Turn implements Now, Around {
  readonly around: Around = this;
  readonly it: Made;
  readonly runs: Behaviour | undefined;
  /** Of someone who moves about, as they stand after their last step. */
  rounds: readonly Body[];
  private asked = false;

  constructor(private readonly plant: Plant, readonly id: string, readonly placed: Placed, readonly m: unknown) {
    this.it = placed.it;
    this.runs = placed.kind.runs;
    this.rounds = bodiesOf(placed, m);
  }

  get at(): Spot {
    return this.placed.item.at;
  }

  get dt(): number {
    return this.plant.dt;
  }

  get time(): number {
    return this.plant.time;
  }

  get layout() {
    return this.plant.layout;
  }

  chance(): number {
    return this.plant.chance();
  }

  goods(): Good[] {
    return this.plant.on(this.id);
  }

  ahead(port: string, good: Good): number {
    const to = this.layout.next.get(end(this.id, port)), next = to && this.plant.turn(to.item);
    // Round an empty ring the question comes back to where it was asked.
    if (!next || this.asked) return 0;
    this.asked = true;
    const room = next.runs?.room?.(next, to!.port, good) ?? 0;
    this.asked = false;
    return room;
  }

  coming(port: string): number {
    const from = this.layout.from.get(end(this.id, port)), other = from && this.plant.turn(from.item), here = this.placed.ports.find((p) => p.id === port);
    if (!other || !here) return -Infinity;
    // Only what is in front of the port: the way there may have come by it before, or lead elsewhere.
    const fronts = other.goods().map((g) => ({ g, p: into(here.at, other.onStage(g)) }))
      .filter(({ g, p }) => Math.abs(p.y) <= here.width / 2 && Math.abs(p.z - here.at.z) < g.size[2]).map(({ g, p }) => p.x + lengthAlong(g, p.yaw) / 2);
    return Math.max(-Infinity, ...fronts);
  }

  pass(good: Good, port: string, over: number): void {
    const to = this.layout.next.get(end(this.id, port)), next = to && this.plant.turn(to.item);
    if (!next?.runs?.enter) return;
    this.plant.move(good, next.id);
    next.runs.enter(next, good, to!.port, over);
  }

  make(what: GoodId, at: Pose, like?: Like): Good {
    return this.plant.make(what, this.id, at, like);
  }

  drop(good: Good): void {
    this.plant.drop(good);
  }

  bodies(): Body[] {
    return this.plant.bodies().filter((b) => b.id !== this.id);
  }

  solids(item: string): readonly Solid[] {
    return solidsNow(this.plant, item);
  }

  allGoods(): Good[] {
    return [...this.plant.goods.values()];
  }

  where(good: Good): Pose {
    return this.plant.poseOf(good);
  }

  says(item: string): Say | null {
    return this.plant.says(item);
  }

  memory(item: string): unknown {
    return this.plant.memory(item);
  }

  offers(item: string): Good[] {
    return this.plant.on(item).filter((g) => this.plant.free(g));
  }

  take(good: Good): boolean {
    return this.plant.take(good, this.id);
  }

  places(good: Good, item: string): Pose[] {
    return this.plant.places(good, item);
  }

  put(good: Good, item: string, at: Pose): boolean {
    return good.on === this.id && this.plant.put(good, item, at);
  }

  shift(from: string, to: string): void {
    for (const good of this.plant.on(from)) if (!good.by) this.plant.move(good, to);
  }

  tell(item: string, order: string): void {
    this.plant.tell(item, order);
  }

  crew(item: string): Mate[] {
    return this.plant.team.crew(item);
  }

  comes(item: string): void {
    this.plant.tally.begun(item);
  }

  goes(item: string): void {
    this.plant.tally.finished(item);
  }

  /** A tool goes over what it holds, on the stage; false when that does nothing to it. */
  gets(stroke: Stroke): boolean {
    return this.runs?.stroke?.(this, stroke) ?? false;
  }

  frees(good: Good): boolean {
    return this.runs?.frees?.(this, good) ?? true;
  }

  /** Where a good could be set down here now, on the stage. */
  nestsFor(good: Good): Pose[] {
    const { kind, it } = this.placed, nests = kind.nests?.(it, good, this.goods()) ?? rows(kind.solids(it, this.m), good);
    return nests.flatMap((at) => this.lies(good, at) ?? []).map((at) => out(this.at, at));
  }

  /** Have a good lie here that is let go at `on` on the stage; false when it can't, and nothing has changed. */
  receive(good: Good, on: Pose): boolean {
    const at = into(this.at, on), pose = this.lies(good, at);
    if (!pose || Math.hypot(pose.x - at.x, pose.y - at.y) > SLIP.by || at.z - pose.z > SLIP.drop || pose.z - at.z > SLIP.by) return false;
    if ((['yaw', 'roll', 'tilt'] as const).some((way) => Math.abs(turned((pose[way] ?? 0) - (at[way] ?? 0))) > SLIP.turn)) return false;
    this.plant.move(good, this.id);
    good.at = pose;
    this.runs?.laid?.(this, good);
    return true;
  }

  private lies(good: Good, at: Pose): Pose | null {
    const { kind, it } = this.placed;
    return this.runs?.lay ? this.runs.lay(this, good, at) : layFlat(kind.solids(it, this.m), this.goods(), good, at);
  }

  /** Its settings have changed. What only stands there keeps the goods that still have a place. */
  adapt(): void {
    if (this.runs) return this.runs.adapt?.(this);
    const solids = this.placed.kind.solids(this.it);
    for (const g of this.goods()) {
      const at = layAgain(solids, this.goods(), g);
      if (at) g.at = at;
      else this.drop(g);
    }
  }

  step(): void {
    this.runs?.step(this);
    this.rounds = bodiesOf(this.placed, this.m);
  }

  /** Where one of its goods is on the stage. */
  onStage(good: Good): Pose {
    return out(this.at, good.at);
  }
}
