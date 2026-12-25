/** What stands in a wall or hangs on it belongs to it: it goes along when the wall is moved, and stays in it when it is changed. */
import { into, out, turned } from '../../frames';
import { kindOf, made } from '../../kinds';
import { type Layout, type Placed, solidsOn } from '../../layout';
import type { Settings, Site, Spot } from '../../types';
import { changed, moved } from '../change';
import { neatSpot } from '../snap/grid';
import { type Wall, placeIn, useOf, wallOf, wallsOf } from './openings';

/** Which wall of `p` holds it: none when it is told to stand by itself. */
function heldIn(thing: Placed, p: Placed): number {
  const { told } = useOf(thing) ?? {};
  return told && thing.it.set[told.field] !== 'wall' ? -1 : wallOf(thing, p);
}

/** These, and what stands in the walls among them. */
export function withWalls({ items }: Layout, ids: readonly string[]): Set<string> {
  const all = new Set(ids);
  for (const id of ids) {
    const p = items.get(id);
    if (p?.kind.wall) for (const [other, thing] of items) if (heldIn(thing, p) >= 0) all.add(other);
  }
  return all;
}

/** What has to be said of a gate or a sign that is now at another spot, `own` being all that moves: a gate stands in a wall when there is one, and what is no longer at a wall stands by itself. */
export function toldAt({ items }: Layout, own: ReadonlySet<string>, id: string, at: Spot): Settings {
  const thing = items.get(id), { use, told } = (thing && useOf(thing)) ?? {}, walls = told ? [...items].filter(([, p]) => p.kind.wall) : [];
  if (!thing || !told || walls.some(([wall, p]) => own.has(wall) && heldIn(thing, p) >= 0)) return {};
  const now = walls.some(([wall, p]) => !own.has(wall) && wallOf(thing, p, at) >= 0), was = thing.it.set[told.field] === 'wall';
  return now === was || (now && use === 'sign') ? {} : { [told.field]: now ? 'wall' : told.away };
}

/** The wall that is where one was before: the same one, or if there are now more or fewer the one that comes nearest to it. A hall may have none left on that side. */
function sameWall(was: Placed, now: Placed, i: number, at: Spot): Wall | undefined {
  const before = wallsOf(was), after = wallsOf(now), { yaw } = before[i].at, skew = (w: Wall) => Math.abs(turned(w.at.yaw - yaw));
  if (before.length === after.length) return after[i];
  const off = (w: Wall) => { const { x, y } = into(w.at, at); return Math.hypot(x, Math.max(0, Math.abs(y) - w.long / 2)) + skew(w); };
  return after.filter((w) => was.kind.path || skew(w) < 0.01).sort((a, b) => off(a) - off(b))[0];
}

/** A site in which only this item has changed, with everything that stood in its walls in them again: on the same side of them, and else as near as can be to where it was. What finds no place there stands by itself. */
export function inWalls({ items }: Layout, site: Site, id: string): Site {
  const was = items.get(id), item = site.items.find((i) => i.id === id), kind = kindOf(item?.kind ?? '');
  if (!was || !item || !kind?.wall) return site;
  const it = made(kind, item), now: Placed = { item, kind, it, ports: [], solids: solidsOn({ item, kind, it }) };
  return [...items].reduce((s, [other, thing]) => {
    const i = heldIn(thing, was), { at } = thing.item, wall = i >= 0 && sameWall(was, now, i, at), told = useOf(thing)?.told;
    if (i < 0) return s;
    const place = wall && placeIn(thing, now, wall, out(wall.at, { ...into(wallsOf(was)[i].at, at), y: into(wall.at, at).y }));
    return place ? moved(s, { [other]: neatSpot(place.at) }) : told ? changed(s, other, { set: { [told.field]: told.away } }) : s;
  }, site);
}
