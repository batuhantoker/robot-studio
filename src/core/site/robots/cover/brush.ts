/** Goes over a part for a robot that hasn't come yet while a stage is run ahead. Nobody sees that, so it needs no arm, only the time one takes. */
import { type Vec3, norm, scale, sub } from '../../../math/linear/vec';
import { out } from '../../frames';
import { say } from '../../people/jobs/words';
import type { Mate, Say } from '../../run/behaviour';
import type { Plant } from '../../run/plant';
import { type Covers, type Finish, finishOf } from '../../surface/finishes';
import type { Patch } from '../../surface/patch';
import { type Rows, placeAt, rowsOf } from '../../surface/rows';
import type { Work } from '../../surface/work';
import type { Spot } from '../../types';
import type { JobSet } from '../fields';
import { type Goes, left } from './left';

/** From one row to the next an arm takes about so long (s), and it looks for something to do so often. */
const TURNS = 0.6, LOOKS = 0.5;
/** An arm works at about this height (m). */
const HIGH = 1;
const IDLE = say('waits', 'Looks for something to do');

/** Along a row, from one place to another. */
interface Row {
  v: number;
  from: number;
  to: number;
  /** So far it has got, and how much of the part it goes over in a second. */
  at: number;
  pace: number;
}

export class Brush implements Goes {
  says: Say = IDLE;
  readonly finish: Finish;
  rows!: Rows;
  private patch: Patch | null = null;
  private through = 0;
  private n = 0;
  private went = new Uint8Array(0);
  private fars = new Float64Array(0);
  private now: Row | null = null;
  private pause = 0;

  constructor(readonly plant: Plant, private readonly key: string, private readonly at: Spot, readonly set: JobSet, covers: Covers, private readonly others: () => readonly Brush[]) {
    this.finish = finishOf(covers, set.speed / 100);
  }

  get mate(): Mate {
    return { does: this.finish.does, gets: true, through: this.through, clear: true };
  }

  far(at: number): number {
    return this.fars[at];
  }

  follows(): boolean {
    return true;
  }

  step(dt: number): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    const { now } = this;
    if (!now) return this.looks();
    now.at += Math.sign(now.to - now.from) * now.pace * dt;
    const isDone = (now.at - now.to) * (now.to - now.from) >= 0, { p, n } = this.place(isDone ? now.to : now.at, now.v);
    this.plant.turn(this.set.on)?.gets({ finish: this.finish, p, way: scale(n, -1) });
    if (isDone) [this.now, this.pause] = [null, TURNS];
  }

  /** Whether there is something for it to do. */
  next(): boolean {
    return this.left().length > 0;
  }

  ends(): void {}

  private get work(): Work | null {
    const { plant, set: { on } } = this, placed = plant.layout.items.get(on), patch = placed?.kind.surface?.(placed.it) ?? null, m = plant.memory(on) as Work;
    if (patch !== this.patch) this.meets(patch);
    return patch && m.is === 'there' && m.job === this.finish.does ? m : null;
  }

  /** Another part, or one that is held another way. */
  private meets(patch: Patch | null): void {
    [this.patch, this.n] = [patch, 0];
    if (!patch) return;
    const { x, y } = this.at, { us, vs } = (this.rows = rowsOf(patch, this.finish));
    this.fars = Float64Array.from({ length: us.length * vs.length }, (_, at) => norm(sub(this.place(us[at % us.length], vs[Math.floor(at / us.length)]).p, [x, y, HIGH])));
  }

  private left() {
    const { work: m, set: { on } } = this;
    if (!m) return [];
    if (this.n !== m.n) [this.n, this.went] = [m.n, new Uint8Array(this.rows.us.length * this.rows.vs.length)];
    const others = this.others().filter((o) => o.set.on === on && o.finish.does === this.finish.does && o.work).map((o) => ({ far: (u: number, v: number) => o.far(placeAt(o.rows, u, v)) }));
    return left(this, m.coats[m.job as Finish['does']], this.went, others);
  }

  private looks(): void {
    const m = this.work, [next] = this.left();
    if (!next) {
      if (m && this.through !== m.n) this.plant.tally.did(this.key);
      if (m) this.through = m.n;
      [this.says, this.pause] = [IDLE, LOOKS];
      return;
    }
    const { rows: { us, vs }, patch, finish: { pace } } = this, { row, from, to } = next, isBack = row % 2 > 0, [a, b] = isBack ? [to, from] : [from, to];
    this.went.fill(1, row * us.length + from, row * us.length + to + 1);
    this.now = { v: vs[row], from: us[a], to: us[b], at: us[a], pace: pace / patch!.long };
    this.says = say('works', 'Works on the part');
  }

  /** On the stage, the tool as far off as it is held. */
  private place(u: number, v: number): { p: Vec3; n: Vec3 } {
    const { item: { at } } = this.plant.layout.items.get(this.set.on)!, { p, n } = this.patch!.at(u, v), { off } = this.finish;
    const spot = out(at, { x: p[0] + off * n[0], y: p[1] + off * n[1], yaw: 0 }), way = out({ x: 0, y: 0, yaw: at.yaw }, { x: n[0], y: n[1], yaw: 0 });
    return { p: [spot.x, spot.y, p[2] + off * n[2]], n: [way.x, way.y, n[2]] };
  }
}
