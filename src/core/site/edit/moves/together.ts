/** What is taken hold of together, items and robots, and the site with all of it somewhere else. */
import { JOIN, type Layout } from '../../layout';
import { LIMITS } from '../../saved';
import type { Settings, Site, Spot } from '../../types';
import { changed, moved } from '../change';
import { SAME } from '../lines/level';
import type { Dragged, Hold, Robots } from '../snap/catches';
import { type Caught, type Ends, atEnds } from '../snap/ends';
import { type Foot, feetOf, footOn } from '../snap/foot';
import { type Move, carry, neatSpot } from '../snap/grid';
import { toldAt } from '../walls/held';
import { reaching } from './grow';

/** A gap so narrow is closed by the piece beside it (m). */
const CLOSES = Math.max(0.03, JOIN.gap);

export interface Held {
  id: string;
  at: Spot;
  /** What lines up with others: nothing of people, who walk. */
  feet: readonly Foot[];
}

/** Each of these that is there, once, in their order. */
export const heldOf = ({ items, site }: Layout, ids: Iterable<string>, robots?: Robots): Held[] => [...new Set(ids)].flatMap((id): Held[] => {
  const p = items.get(id), robot = site.robots?.find((r) => r.key === id), stands = robots?.get(id), foot = stands && footOn(stands);
  if (p) return [{ id, at: p.item.at, feet: p.kind.group === 'people' ? [] : feetOf(p) }];
  return robot ? [{ id, at: robot.at, feet: foot ? [{ ...foot, at: carry(stands.at, robot.at)(foot.at) }] : [] }] : [];
});

const same = (a: Spot, b: Spot): boolean => Math.abs(a.x - b.x) < SAME && Math.abs(a.y - b.y) < SAME && Math.abs(a.yaw - b.yaw) < SAME;

/** The site with these moved and set like this. It stays the one it was when nothing comes of it, or when something would be further off than a site reaches. */
export function carried(layout: Layout, held: readonly Held[], move: Move, sets: ReadonlyMap<string, Settings> = new Map()): Site {
  const { site } = layout, own = new Set(held.map((h) => h.id)), to = held.map(({ id, at }) => ({ id, at, now: neatSpot(move(at)) })).filter(({ at, now }) => !same(at, now));
  if (to.some(({ now: { x, y, yaw } }) => !(Math.max(Math.abs(x), Math.abs(y), Math.abs(yaw)) <= LIMITS.far))) return site;
  const changes = [...sets, ...to.map(({ id, now }) => [id, toldAt(layout, own, id, now)] as const)].filter(([, set]) => Object.keys(set).length);
  if (!to.length && !changes.length) return site;
  return changes.reduce((s, [id, set]) => changed(s, id, { set }), moved(site, Object.fromEntries(to.map(({ id, now }) => [id, now]))));
}

/** With a joint made. Where another end then all but meets one, its piece is made as long as that takes. */
export function joinedBy(layout: Layout, held: readonly Held[], { own, others }: Ends, { move, sets, hold }: Caught): Dragged {
  const site = own.reduce((s, { item, port }) => {
    const { x, y } = move(port.at), next = others.find(({ port: { at, way } }) => {
      const far = Math.hypot(x - at.x, y - at.y);
      return way !== port.way && far > SAME && far <= CLOSES;
    });
    return next ? reaching(s, layout.items.get(item)!, port.id, next.port.at) : s;
  }, carried(layout, held, move, sets));
  return { site, hold };
}

/** The same, where ends that come so near that they count as joined meet exactly. */
export function settled(layout: Layout, held: readonly Held[], ends: Ends, move: Move, hold: Hold | null = null): Dragged {
  const joint = atEnds(layout, new Set(held.map((h) => h.id)), ends, move, { ...JOIN, round: false });
  return joint ? joinedBy(layout, held, ends, joint) : { site: carried(layout, held, move), hold };
}
