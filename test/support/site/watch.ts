/** Runs a site and writes down what must never happen: goods that stand in each other, jump, spin, vanish or are nowhere. */
import { turned } from '@/core/site/frames';
import type { Good } from '@/core/site/goods';
import { boxOf } from '@/core/site/run/lay';
import type { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import type { Pose } from '@/core/site/types';

/** The fastest a good may go (m/s, rad/s): a brisk walk, a turn and a reach at once. */
const FAST = { by: 3, turn: 6 };

interface Seen {
  good: Good;
  at: Pose;
  on: string | null;
}

const kindIn = (on: string | null): string => on?.replace(/-\d+$/, '') ?? 'nothing';

export class Watch {
  /** Each thing that went wrong, with where it did first. */
  readonly wrong = new Map<string, string>();
  private last = new Map<string, Seen>();

  /** `leaves` are the kinds goods leave the site by. */
  constructor(private readonly plant: Plant, private readonly leaves: readonly string[] = ['outfeed']) {
    this.look(0);
  }

  /** On by so many seconds, in frames of that length or as `frame` gives them, and a look after every one. */
  run(seconds: number, frame: number | (() => number) = 1 / 30): this {
    for (let t = 0; t < seconds - 1e-9;) {
      const dt = Math.min(typeof frame === 'number' ? frame : frame(), seconds - t);
      this.plant.advance(dt);
      this.look(dt);
      t += dt;
    }
    return this;
  }

  /** After a change made by hand, goods may be elsewhere or gone. */
  changed(): this {
    this.last = new Map();
    this.look(0);
    return this;
  }

  private tell(what: string, more: string): void {
    if (!this.wrong.has(what)) this.wrong.set(what, `${more}, at ${this.plant.time.toFixed(2)} s`);
  }

  private look(dt: number): void {
    const now = new Map([...this.plant.goods.values()].map((good) => [good.id, { good, at: this.plant.poseOf(good), on: good.on }]));
    for (const [id, { at, on }] of now) {
      if (!Object.values(at).every((v) => v === undefined || Number.isFinite(v))) this.tell('a good is nowhere', `${id} on ${on}`);
      const was = this.last.get(id), way = was && (was.on === on ? `on ${kindIn(on)}` : `from ${kindIn(was.on)} to ${kindIn(on)}`);
      if (!was) continue;
      const by = Math.hypot(at.x - was.at.x, at.y - was.at.y, at.z - was.at.z), turn = Math.max(...(['yaw', 'tilt', 'roll'] as const).map((k) => Math.abs(turned((at[k] ?? 0) - (was.at[k] ?? 0)))));
      if (by > FAST.by * dt + 0.002) this.tell(`a good jumps ${way}`, `${id} by ${by.toFixed(3)} m`);
      if (turn > FAST.turn * dt + 0.002) this.tell(`a good spins ${way}`, `${id} by ${turn.toFixed(3)} rad`);
    }
    for (const [id, { on }] of this.last) if (!now.has(id) && !this.leaves.includes(kindIn(on))) this.tell(`a good vanishes from ${kindIn(on)}`, id);
    this.last = now;
    const all = [...now.values()];
    all.forEach((a, i) => {
      for (const b of all.slice(0, i)) {
        if (Math.abs(a.at.x - b.at.x) > 1 || Math.abs(a.at.y - b.at.y) > 1) continue;
        const deep = overlap(boxOf(a.good, a.at), boxOf(b.good, b.at));
        if (deep > 0.001) this.tell(`goods stand in each other on ${[a.on, b.on].map(kindIn).sort().join(' and ')}`, `${a.good.id} (${a.on}) in ${b.good.id} (${b.on}) by ${(deep * 1000).toFixed(0)} mm`);
      }
    });
  }
}
