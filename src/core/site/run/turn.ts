/** One item's turn in a step: what it sees of itself, of its goods and of the rest of the site. */
import { into, out } from '../frames';
import { GOODS, type Good, type GoodId } from '../goods';
import type { Made } from '../kind';
import { type Placed, end, solidsOn } from '../layout';
import type { Pose, Spot } from '../types';
import type { Around, Behaviour, Body, Now, Say } from './behaviour';
import { layFlat, rows } from './lay';
import type { Plant } from './plant';

export class Turn implements Now, Around {
  readonly around: Around = this;
  readonly it: Made;
  readonly runs: Behaviour | undefined;

  constructor(private readonly plant: Plant, readonly id: string, readonly placed: Placed, readonly m: unknown) {
    this.it = placed.it;
    this.runs = placed.kind.runs;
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

  ahead(port: string): number {
    const to = this.layout.next.get(end(this.id, port)), next = to && this.plant.turn(to.item);
    return next?.runs?.room?.(next, to!.port) ?? 0;
  }

  pass(good: Good, port: string, over: number): void {
    const to = this.layout.next.get(end(this.id, port)), next = to && this.plant.turn(to.item);
    if (!next?.runs?.enter) return;
    this.plant.move(good, next.id);
    next.runs.enter(next, good, to!.port, over);
  }

  make(what: GoodId, at: Pose): Good {
    return this.plant.make(what, this.id, at);
  }

  drop(good: Good): void {
    this.plant.drop(good);
  }

  bodies(): Body[] {
    return this.plant.bodies().filter((b) => b.id !== this.id);
  }

  says(item: string): Say | null {
    return this.plant.says(item);
  }

  offers(item: string): Good[] {
    const other = this.plant.turn(item);
    return other ? other.goods().filter((g) => other.frees(g)) : [];
  }

  frees(good: Good): boolean {
    return this.runs?.frees?.(this, good) ?? true;
  }

  take(good: Good): boolean {
    if (!good.on || !this.plant.turn(good.on)?.frees(good)) return false;
    this.plant.move(good, this.id);
    return true;
  }

  put(good: Good, item: string): boolean {
    const other = this.plant.turn(item);
    if (!other) return false;
    const { kind, it } = other.placed;
    return (kind.nests?.(it) ?? rows(kind.solids(it, other.m), good)).some((at) => other.lay(good, at));
  }

  /** Have a good lie here, at `at` in this item's frame if it can; false when it can't, and nothing has changed. */
  lay(good: Good, at: Pose): boolean {
    const { kind, it } = this.placed;
    const pose = this.runs?.lay ? this.runs.lay(this, good, at) : layFlat(kind.solids(it, this.m), this.goods(), good, at);
    if (!pose) return false;
    this.plant.move(good, this.id);
    good.at = pose;
    return true;
  }

  /** The same for a pose on the stage. */
  layAt(good: Good, on: Pose): boolean {
    return this.lay(good, into(this.at, on));
  }

  tell(item: string, order: string): void {
    this.plant.tell(item, order);
  }

  /** Those who walk are where their moving drum is now. */
  body(): Body | null {
    const s = this.placed.kind.group === 'people' ? solidsOn(this.placed, this.m).find((d) => d.moves) : undefined;
    return s ? { id: this.id, x: s.at.x, y: s.at.y, r: s.size[0] / 2 } : null;
  }

  /** Where one of its goods is on the stage. */
  onStage(good: Good): Pose {
    return out(this.at, good.at);
  }
}

/** A new good, before it has a place. */
export const newGood = (id: string, what: GoodId): Good =>
  ({ id, what, size: [...GOODS[what].size], mass: GOODS[what].mass, done: [], on: null, by: null, at: { x: 0, y: 0, z: 0, yaw: 0 } });
