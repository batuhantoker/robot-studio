/** One item's turn in a step: what it sees of itself and of its goods, and what it does with them. */
import { across, into, out, turned } from '../frames';
import { type Good, type GoodId, type Like, lengthAlong } from '../goods';
import type { Made } from '../kind';
import { type Placed, end } from '../layout';
import type { Stroke } from '../surface/coat';
import type { Pose, Spot } from '../types';
import type { Around, Behaviour, Body, Now } from './behaviour';
import { SLIP, layAgain, layFlat, rows } from './lay';
import type { Plant } from './plant';
import { bodiesOf } from './shape';
import { Sight } from './sight';

export class Turn extends Sight implements Now {
  readonly around: Around = this;
  readonly it: Made;
  readonly runs: Behaviour | undefined;
  /** Of someone who moves about, as they stand after their last step. */
  rounds: readonly Body[];
  private asked = false;

  constructor(plant: Plant, id: string, readonly placed: Placed, readonly m: unknown) {
    super(plant, id);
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
    const lies = across(other.at, here.at), all = other.goods().filter(({ at, size }) => Math.abs(at.z - here.at.z) < size[2] && Math.abs(lies(at).y) <= here.width / 2);
    return Math.max(-Infinity, ...all.map((g) => { const { x, yaw } = into(here.at, other.onStage(g)); return x + lengthAlong(g, yaw) / 2; }));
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
