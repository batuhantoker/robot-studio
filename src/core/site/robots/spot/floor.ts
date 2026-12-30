/** Where on the floor a robot can stand: clear of all that is there, of where people work, and of where they walk. */
import { type Robots, indoors, isClear, obstacles, onStage, roundOf } from '../../edit/place';
import { flat, into } from '../../frames';
import type { Solid } from '../../kind';
import { type Layout, solidsOn } from '../../layout';
import type { Spot } from '../../types';
import { type Foot, standSolids } from '../stand';

/** Someone at work, and the least that is known of an arm without a stand (m); and the air round either (m). */
const PERSON = 0.6, HEAD = 1.8, LOW = 0.3, AIR = 0.02;

const place = (at: Spot): Solid => ({ part: 'place', shape: 'box', at: { ...at, z: 0 }, size: [PERSON, PERSON, HEAD] });
const line = (a: Spot, b: Spot): Solid => ({ part: 'line', shape: 'box', at: { ...flat((a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x)), z: 0 }, size: [Math.hypot(b.x - a.x, b.y - a.y), AIR, 1] });

export class Floor {
  private readonly things: Solid[];
  private readonly walls: Solid[];
  private readonly kept: Solid[];
  private readonly room: Solid | null;

  /** It is at `from` now, and stays on that side of every wall, fence and light curtain. `own` is what it works at: it stands where somebody would who works there. `ways` are kept free as well. */
  constructor(private readonly layout: Layout, private readonly others: Robots, private readonly from: Spot, own: ReadonlySet<string>, ways: readonly Solid[] = []) {
    const all = [...layout.items.values()], doors = all.flatMap(({ item, kind, it }) => (kind.group === 'building' ? onStage(item.at, kind.opens?.(it) ?? []) : []));
    const people = all.flatMap(({ item, kind, it, solids }) => [
      ...(own.has(item.id) || kind.group === 'belts' ? [] : onStage(item.at, (kind.stands?.(it) ?? []).slice(0, 1).map(place))),
      ...(kind.group === 'people' ? onStage(item.at, roundOf(it.path)) : kind.path ? solids.filter((s) => s.mark).map(({ part, shape, at, size: [l, w] }): Solid => ({ part, shape, at, size: [l, w, HEAD] })) : []),
    ]);
    this.kept = [...doors, ...people, ...ways];
    this.things = [...obstacles(layout, others).filter((s) => !s.mark), ...this.kept];
    this.walls = [...all.filter((p) => p.kind.wall).flatMap((p) => solidsOn({ ...p, it: { ...p.it, gaps: [] } })).filter((s) => !s.mark), ...doors];
    this.room = indoors(layout);
  }

  isFree(at: Spot, foot: Foot, high: number): boolean {
    const all = onStage(at, [...standSolids(foot, high), { part: 'foot', shape: 'box', at: { ...flat(foot.x, foot.y), z: high }, size: [foot.wide, foot.wide, LOW] }]).map((s): Solid => ({ ...s, size: [s.size[0] + 2 * AIR, s.size[1] + 2 * AIR, s.size[2]] }));
    return this.isIn(all[0]) && isClear(all, this.things) && isClear([line(this.from, at)], this.walls);
  }

  /** Whether something that isn't on the layout would stand clear there; walls give way to what `opens` them. */
  hasRoom(solids: readonly Solid[], opens: readonly Solid[] = []): boolean {
    const { layout, others, things, kept } = this, all = solids.filter((s) => !s.mark);
    return all.every((s) => this.isIn(s)) && isClear(all, opens.length ? [...obstacles(layout, others, opens).filter((s) => !s.mark), ...kept] : things);
  }

  private isIn({ at, size: [l, w] }: Solid): boolean {
    const { room } = this;
    if (!room) return true;
    const { x, y, yaw } = into(room.at, at), [c, s] = [Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))];
    return Math.abs(x) < (room.size[0] - c * l - s * w) / 2 && Math.abs(y) < (room.size[1] - s * l - c * w) / 2;
  }
}
