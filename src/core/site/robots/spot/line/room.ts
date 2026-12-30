/** Where a robot at a line and its things have room: clear of all that stands there, of each other, and of the way of what is built there. */
import { type Robots, isClear, onStage } from '../../../edit/place';
import { flat } from '../../../frames';
import type { Solid } from '../../../kind';
import { type Layout, layout as laidOut } from '../../../layout';
import { builtAt } from '../../../line/built';
import { roomOf } from '../../../line/places/size';
import type { Body } from '../../../run/behaviour';
import type { Site, Spot } from '../../../types';
import { standSolids } from '../../stand';
import { Floor } from '../floor';
import type { Place } from '../look';
import type { Hand } from './setup';

/** How much of an arm above its foot is kept clear of its things (m). */
const FOOT = 0.6;

const standing = (bodies: readonly Body[]): Robots => new Map(bodies.map(({ id, x, y, solids = [] }) => [id, { at: flat(x, y), solids }]));

/** Where units go by, all along the line. */
const waysOf = (layout: Layout): Solid[] => [...layout.items].flatMap(([id, { ports, solids }]) => {
  if (!ports.some((p) => p.line)) return [];
  const { side, high } = roomOf(builtAt(layout, id)).passes;
  return solids.filter((s) => s.part === 'rollers').map((s) => ({ ...s, part: 'way', size: [s.size[0], 2 * side, high] }));
});

export class Room {
  private readonly floor: Floor;

  /** `own` are its things, and `work` is all that it works at. */
  constructor(site: Site, private readonly hand: Hand, from: Spot, others: readonly Body[], private readonly own: readonly string[], work: readonly string[]) {
    const bare = laidOut({ ...site, items: site.items.filter((i) => !own.includes(i.id)) });
    this.floor = new Floor(bare, standing(others), from, new Set(work), waysOf(bare));
  }

  isFree({ at, stand }: Place): boolean {
    return this.floor.isFree(at, this.hand.foot, stand);
  }

  /** Whether one of its things has room where it is on a site, beside the robot and the other things. */
  takes(site: Site, id: string, { at, stand }: Place): boolean {
    const { floor, hand: { foot }, own } = this, { items } = laidOut(site), { item, kind, it, solids } = items.get(id)!, plate = { part: 'foot', shape: 'box', at: { ...flat(foot.x, foot.y), z: stand }, size: [foot.wide, foot.wide, FOOT] } satisfies Solid;
    const near = [...onStage(at, [...standSolids(foot, stand), plate]), ...own.flatMap((o) => (o === id ? [] : items.get(o)!.solids))];
    return isClear(solids, near) && floor.hasRoom(solids, onStage(item.at, kind.opens?.(it) ?? []));
  }
}
