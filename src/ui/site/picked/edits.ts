/** The arithmetic behind the settings and the buttons. Simple until `core/site/edit` has its own: there what is joined comes along. */
import { added, changed, differing, moved, newId } from '../../../core/site/edit/change';
import { joined } from '../../../core/site/edit/lines';
import { roomFor } from '../../../core/site/edit/place';
import { turned as within } from '../../../core/site/frames';
import { made } from '../../../core/site/kinds';
import { type Layout, end } from '../../../core/site/layout';
import type { Standing } from '../../../core/site/solids';
import type { Settings, Site, Spot } from '../../../core/site/types';

/** So many things can be put on a stage by hand. */
export const FULL = 200;
/** Between a robot and its copy (m). */
const BESIDE = 1.2;

type Robots = ReadonlyMap<string, Standing>;

const spotOf = ({ site, items }: Layout, id: string): Spot | undefined => items.get(id)?.item.at ?? site.robots?.find((r) => r.key === id)?.at;

/** A setting changed; the same site when that comes to nothing. */
export function adjusted({ site, items }: Layout, id: string, set: Settings): Site {
  const p = items.get(id);
  if (!p) return site;
  const now = made(p.kind, { set: differing(p.kind, { ...p.item.set, ...set }) }).set;
  return Object.keys(now).every((k) => now[k] === p.it.set[k]) ? site : changed(site, id, { set });
}

/** Whether nothing of these is joined to what would stay. */
export const mayTurn = (layout: Layout, ids: readonly string[]): boolean => ids.length > 0 && [...joined(layout, ids)].every((id) => ids.includes(id));

export function turned(layout: Layout, ids: readonly string[], angle: number): Site {
  const spots = ids.flatMap((id) => { const at = spotOf(layout, id); return at ? [[id, at] as const] : []; });
  if (!mayTurn(layout, ids) || !spots.length) return layout.site;
  const mid = (axis: 'x' | 'y') => { const all = spots.map(([, at]) => at[axis]); return (Math.min(...all) + Math.max(...all)) / 2; };
  const [x, y, c, s] = [mid('x'), mid('y'), Math.cos(angle), Math.sin(angle)];
  return moved(layout.site, Object.fromEntries(spots.map(([id, at]) => [id, { x: x + c * (at.x - x) - s * (at.y - y), y: y + s * (at.x - x) + c * (at.y - y), yaw: within(at.yaw + angle) }])));
}

/** Copies of things and robots, and their ids. */
export function copied(layout: Layout, ids: readonly string[], _robots: Robots): { site: Site; ids: string[] } {
  let site = layout.site;
  const made: string[] = [], bodies = (site.robots ?? []).map(({ key, at }) => ({ id: key, x: at.x, y: at.y, r: 0.4 }));
  for (const id of ids) {
    const p = layout.items.get(id), robot = site.robots?.find((r) => r.key === id);
    if (p && !p.kind.single) {
      const [next, copy] = added(site, p.kind, { ...roomFor(layout, p.kind, p.item.at, bodies, p.item.set), yaw: p.item.at.yaw }, p.item.set, p.item.path);
      [site] = [next, made.push(copy)];
    } else if (robot) {
      const key = newId({ items: site.robots!.map((r) => ({ id: r.key.replace(/\D*/, 'r-'), kind: 'r', at: r.at, set: {} })) }, 'r').replace('-', '');
      [site] = [{ ...site, robots: [...site.robots!, { ...robot, key, at: { ...robot.at, y: robot.at.y + BESIDE } }] }, made.push(key)];
    }
  }
  return { site, ids: made };
}

/** A thing or a robot exactly at a spot, off its line if it was in one. */
export function putAt(layout: Layout, id: string, at: Spot): Site {
  const was = spotOf(layout, id);
  return !was || (['x', 'y', 'yaw'] as const).every((k) => was[k] === at[k]) ? layout.site : moved(layout.site, { [id]: at });
}

/** Of what is taken out of a line, the piece before the gap: while it is picked, one click on a conveyor closes the gap. */
export function beforeGap({ items, from }: Layout, ids: readonly string[]): string[] {
  const all = ids.flatMap((id) => (items.get(id)?.ports ?? []).flatMap((p) => from.get(end(id, p.id))?.item ?? []));
  return all.filter((id) => !ids.includes(id)).slice(0, 1);
}
