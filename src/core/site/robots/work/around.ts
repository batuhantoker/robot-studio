/** What stands and lies within an arm's reach at this moment. */
import { into } from '../../frames';
import type { Good } from '../../goods';
import type { Solid } from '../../kind';
import type { Layout, Placed } from '../../layout';
import { isWhole } from '../../products/all';
import { boxOf } from '../../run/lay';
import type { Plant } from '../../run/plant';
import { solidsNow } from '../../run/shape';
import type { Arm } from '../arm/types';
import { nextOn } from './ways';

/** Past its reach (m): the longest good it could hold. */
const MORE = 0.5;
/** What is so many times as far off as it reaches is out of reach however it goes there. */
export const OFF = 1.15;

export class Around {
  private when = '';
  private things: Solid[] = [];
  private goods = new Map<Good, Solid>();
  private later: { of: Layout; solids: Solid[] } | null = null;

  constructor(private readonly plant: Plant, private readonly arm: Arm, private readonly far: number) {}

  /** Everything that stands there, by what it is made of: the same text as long as nobody changes it. */
  get stands(): string {
    return JSON.stringify([...this.plant.layout.items].flatMap(([id, p]) => (this.counts(p) ? [id, p.solids.filter(this.isNear), p.it.set] : [])));
  }

  /** Whether even the nearest of an item is out of reach. */
  misses(id: string): boolean {
    const [x, y] = this.arm.base.p, solids = this.plant.layout.items.get(id)?.solids.filter((s) => !s.mark) ?? [];
    return solids.every(({ at, size: [l, w] }) => { const p = into(at, { x, y, yaw: 0 }); return Math.hypot(Math.max(Math.abs(p.x) - l / 2, 0), Math.max(Math.abs(p.y) - w / 2, 0)) > OFF * this.far; });
  }

  /** What will stand there on the next pallets that trucks bring. */
  get next(): readonly Solid[] {
    const { layout } = this.plant;
    if (this.later?.of !== layout) this.later = { of: layout, solids: [...layout.items.keys()].flatMap((id) => nextOn(layout, id)).filter(this.isNear) };
    return this.later.solids;
  }

  /** Its solids without these goods. */
  without(goods: readonly (Good | null | undefined)[]): Solid[] {
    const { plant, plant: { layout } } = this, when = `${plant.time} ${plant.moves}`;
    if (when !== this.when) {
      this.when = when;
      this.things = [...[...layout.items].flatMap(([id, p]) => (this.counts(p) ? solidsNow(plant, id).filter((s) => !s.mark) : [])), ...plant.robots.flatMap((r) => r.solids ?? [])].filter(this.isNear);
      // What is on a belt or built on a line moves on, and people get out of the way with what they have.
      const lie = [...plant.goods.values()].filter((g) => !g.by && !isWhole(g.what) && !['belts', 'people'].includes(layout.items.get(g.on ?? '')?.kind.group ?? ''));
      this.goods = new Map(lie.map((g) => [g, boxOf(g, plant.poseOf(g))] as const).filter(([, s]) => this.isNear(s)));
    }
    return [...this.things, ...[...this.goods].flatMap(([g, s]) => (goods.includes(g) ? [] : [s]))];
  }

  private counts = ({ kind }: Placed): boolean => kind.group !== 'people';

  private isNear = ({ at, size: [l, w] }: Solid): boolean => {
    const [x, y] = this.arm.base.p;
    return Math.hypot(at.x - x, at.y - y) < this.far + MORE + Math.hypot(l, w) / 2;
  };
}
