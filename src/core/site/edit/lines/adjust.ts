/** Changing one piece of a line: what is joined after it goes along with its end, and all on its level take over a new height. */
import { out, turned } from '../../frames';
import type { Port } from '../../kind';
import { made } from '../../kinds';
import type { Layout, Placed } from '../../layout';
import type { Item, Settings, Site, Spot } from '../../types';
import { changed, differing, moved } from '../change';
import { roundFrom } from '../landing/round';
import { type Move, carry, neatSpot } from '../snap/grid';
import { inWalls } from '../walls/held';
import { atWalls, useOf } from '../walls/openings';
import { alongside } from './beside';
import { builds } from './built';
import { SAME, type Wanted, followed, partner } from './level';

const portsAt = ({ kind }: Placed, item: Item): Port[] => (kind.ports?.(made(kind, item)) ?? []).map((p) => ({ ...p, at: out(item.at, p.at) }));

const stays = (a: Spot, b: Spot): boolean => Math.hypot(a.x - b.x, a.y - b.y) < SAME && Math.abs(turned(a.yaw - b.yaw)) < SAME;

/** Where everything joined to a changed piece goes: along with the end it hangs on. In a ring each goes with the end it is nearer to, so that it opens at the far side. */
function along(layout: Layout, id: string, ports: readonly Port[]): Map<string, Move | null> {
  const seen = new Set([id]), ends = layout.items.get(id)!.ports.flatMap((was) => {
    const now = ports.find((p) => p.id === was.id), to = partner(layout, id, was.id), other = to && layout.items.get(to.item)!.ports.find((p) => p.id === to.port);
    return now && other ? [{ item: to.item, move: stays(was.at, now.at) ? null : carry(other.at, now.at) }] : [];
  });
  // Of two that are as near, the one that moves comes first.
  const queue = ends.sort((a, b) => Number(!a.move) - Number(!b.move)), moves = new Map<string, Move | null>();
  for (const { item, move } of queue) {
    if (seen.has(item)) continue;
    seen.add(item);
    moves.set(item, move);
    for (const p of layout.items.get(item)!.ports) {
      const next = partner(layout, item, p.id);
      if (next && !seen.has(next.item)) queue.push({ item: next.item, move });
    }
  }
  return moves;
}

/** The site with this in the place of the item it was, and all that belongs to it with it. */
export function replaced(layout: Layout, item: Item): Site {
  const { site, items } = layout, p = items.get(item.id)!, ports = portsAt(p, item), moves = along(layout, item.id, ports), to: Record<string, Spot> = {}, wanted: Wanted[] = [];
  for (const [id, move] of moves) if (move) to[id] = neatSpot(move(items.get(id)!.item.at));
  for (const { id, at } of ports) {
    const other = partner(layout, item.id, id), was = p.ports.find((q) => q.id === id);
    if (other && was && Math.abs(was.at.z - at.z) > SAME) wanted.push({ ...other, z: at.z });
  }
  const sets = followed(layout, wanted, new Set([...items.keys()].filter((id) => id !== item.id)));
  const now = moved({ ...site, items: site.items.map((i) => (i.id === item.id ? item : i)) }, to), next = inWalls(layout, [...sets].reduce((s, [id, set]) => changed(s, id, { set }), now), item.id);
  return p.ports.some((q) => q.line) ? alongside(layout, next, item, moves) : next;
}

function robotSet(site: Site, key: string, set: Settings): Site {
  const now = changed(site, key, { set }), of = ({ robots }: Site) => JSON.stringify(robots?.find((r) => r.key === key)?.set);
  return of(now) === of(site) ? site : now;
}

/** A setting changed in the panel; what is built is changed on all of its line. Goods go on coming into the piece where they did, and nothing else is changed on it. `here` is where somebody is who has walked off. */
export function adjusted(layout: Layout, id: string, set: Settings, here?: Spot): Site {
  const { site, items } = layout, p = items.get(id);
  if (!p) return robotSet(site, id, set);
  if ('product' in set) return set.product === p.it.set.product ? site : builds(layout, id, String(set.product));
  const next = differing(p.kind, { ...p.item.set, ...set }), now = made(p.kind, { ...p.item, set: next }).set;
  if (Object.keys(now).every((k) => now[k] === p.it.set[k])) return site;
  const item = { ...p.item, set: next }, enters = p.ports.find((q) => q.way === 'in'), there = enters && portsAt(p, item).find((q) => q.id === enters.id);
  if (there) return replaced(layout, { ...item, at: neatSpot(carry(there.at, enters.at)(item.at)) });
  if (p.kind.group === 'people' && !item.path && !p.it.path.length && made(p.kind, item).path.length) {
    const path = roundFrom(layout, here ?? item.at, item.at);
    return replaced(layout, { ...item, ...(path && { path }) });
  }
  // Told to stand in a wall, it goes to the nearest one.
  const told = useOf(p)?.told, wall = told && now[told.field] === 'wall' && p.it.set[told.field] !== 'wall' ? atWalls(layout, { ...p, item, it: made(p.kind, item) }, item.at, Infinity) : null;
  return replaced(layout, wall ? { ...item, at: neatSpot(wall.at) } : item);
}
