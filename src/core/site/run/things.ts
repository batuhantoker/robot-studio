/** All that stands and lies on a stage at this moment: what is under a point, what a ray meets, and which goods are at hand. */
import type { Vec3 } from '../../math/linear/vec';
import type { Good } from '../goods';
import type { Solid } from '../kind';
import type { Layout } from '../layout';
import { type Hit, firstHit, topOf, under } from '../solids';
import { away } from './hands';
import { boxOf } from './lay';
import type { Plant } from './plant';
import { solidsNow } from './shape';

/** An item or a good, inside a circle on the floor. */
export interface Thing {
  id: string;
  solids: readonly Solid[];
  x: number;
  y: number;
  r: number;
  good?: Good;
  /** In the hand of whoever may touch it: with its tool it does. */
  held?: boolean;
}

/** Nobody meets a mark, and a wall that is cut away for the eye is there all the same. */
const met = (solids: readonly Solid[]): Solid[] => solids.filter((s) => !s.mark).map((s) => (s.oneWay ? { ...s, oneWay: undefined } : s));

function thing(id: string, solids: readonly Solid[], good?: Good): Thing {
  const middle = (all: number[]) => (Math.min(...all) + Math.max(...all)) / 2, x = middle(solids.map((s) => s.at.x)), y = middle(solids.map((s) => s.at.y));
  return { id, solids, x, y, r: Math.max(...solids.map(({ at, size: [l, w] }) => Math.hypot(at.x - x, at.y - y) + Math.hypot(l, w) / 2)), good };
}

export class Things {
  private layout: Layout | null = null;
  private seen = '';
  private still: Thing[] = [];
  private moving: string[] = [];
  private things: Thing[] = [];

  constructor(private readonly plant: Plant) {}

  /** Each as it is now, without what a robot holds. */
  all(): readonly Thing[] {
    const { plant, plant: { layout, goods } } = this, now = `${plant.time} ${plant.moves}`;
    if (layout === this.layout && now === this.seen) return this.things;
    if (layout !== this.layout) {
      const items = [...layout.items].filter(([, p]) => p.solids.some((s) => !s.mark)), moves = ([, p]: (typeof items)[number]) => p.solids.some((s) => s.moves);
      this.still = items.filter((i) => !moves(i)).map(([id, p]) => thing(id, met(p.solids)));
      this.moving = items.filter(moves).map(([id]) => id);
    }
    [this.layout, this.seen] = [layout, now];
    this.things = [...this.still, ...this.moving.map((id) => thing(id, met(solidsNow(plant, id))))];
    for (const { id, solids } of plant.robots) if (solids?.length) this.things.push(thing(id, solids));
    for (const g of goods.values()) if (!g.by) this.things.push(thing(g.id, [boxOf(g, plant.poseOf(g))], g));
    return this.things;
  }

  /** The highest top at or below `z` over a point of the floor, or the floor, 0. */
  below(x: number, y: number, z: number): number {
    let top = 0;
    for (const t of this.all()) {
      const s = (x - t.x) ** 2 + (y - t.y) ** 2 <= t.r ** 2 && under(t.solids, x, y, z);
      if (s) top = Math.max(top, topOf(s));
    }
    return top;
  }

  hit(from: Vec3, dir: Vec3): Hit | null {
    const [dx, dy] = dir, long = dx * dx + dy * dy;
    let best: Hit | null = null;
    for (const t of this.all()) {
      const x = t.x - from[0], y = t.y - from[1], on = long && Math.max(0, (x * dx + y * dy) / long);
      const hit = (x - on * dx) ** 2 + (y - on * dy) ** 2 <= t.r ** 2 && firstHit(t.solids, from, dir);
      if (hit && (!best || hit.t < best.t)) best = hit;
    }
    return best;
  }

  /** The nearest good within `reach` of a point that can be taken; `only` those. */
  near(p: Vec3, reach: number, only: (good: Good) => boolean = () => true): Good | null {
    let best: Good | null = null, least = reach;
    for (const { x, y, r, good } of this.all()) {
      if (!good || Math.hypot(p[0] - x, p[1] - y) > r + least) continue;
      const d = away(good, this.plant.poseOf(good), p);
      if (d <= least && this.plant.free(good) && only(good)) [best, least] = [good, d];
    }
    return best;
  }

  /** Those that can be taken within `far` of a spot on the floor. */
  within(x: number, y: number, far: number): Good[] {
    return this.all().flatMap(({ good, ...t }) => (good && Math.hypot(x - t.x, y - t.y) <= far && this.plant.free(good) ? [good] : []));
  }
}
