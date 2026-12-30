/** Where a new thing lands: joined to what is selected, at work where it is needed, or at the nearest free place. */
import { flat, out } from '../../frames';
import type { Kind } from '../../kind';
import { made } from '../../kinds';
import type { Layout } from '../../layout';
import type { Settings, Site, Spot } from '../../types';
import { added, called, changed } from '../change';
import { cutIn } from '../lines/cut';
import { FULL, type Robots, type Thing, freeSpot, roundOf, wayOn } from '../place';
import { type End, type Fit, freeEnds, sided } from './ends';
import { isHall, roundAll } from './hall';
import { besideLine, supplied } from './machine';
import { ringRound } from './ring';
import { atWall } from './wall';
import { employed } from './work';

export interface Asked {
  /** Where the user looks; its turn is the quarter turn nearest to the right of the screen. */
  view: Spot;
  picked: readonly string[];
  /** Everyone who isn't in the layout as they stand now: robots, and people who have walked off. */
  robots: Robots;
  /** Dropped here by hand: it stays there, turned like this, except where it goes into a belt. */
  at?: Spot;
}

export interface Landed {
  /** The same as before when nothing could be added. */
  site: Site;
  /** What was added, or what was there already where there can be only one; '' when the stage is full. */
  id: string;
  /** What else changed, or why nothing did. */
  note?: string;
}

/** Where the first line starts, from the middle of the view, and how much floor is kept free ahead of it (m). */
const START = flat(-3, 1.5), FIRST = 6;

export const fullNote = `This stage is full: it holds ${FULL} things. Delete something to add more.`;

const works = (kind: Kind): boolean => kind.group === 'machines' && !kind.ports && !!kind.stands;

/** Something new as it looks for a place, with the floor its line needs to go on, or whoever walks a round. */
export function thingOf(kind: Kind, set: Settings, ahead?: number): Thing {
  const it = made(kind, { set }), ways = (kind.ports?.(it) ?? []).filter((p) => p.way === 'out');
  return { solids: kind.solids(it), stands: kind.stands?.(it), ahead: kind.group === 'people' ? roundOf(it.path) : ways.map((p) => wayOn(p.at, p.width, ahead)) };
}

/** Conveyors, and what is drawn along a line or only painted, lie across the view; everything else shows its front. */
export function facing(kind: Kind, set: Settings, { yaw }: Spot): number {
  const it = made(kind, { set });
  return kind.ports || it.path.length || kind.solids(it).every((s) => s.mark) ? yaw : yaw - Math.PI / 2;
}

/** The nearest free place to the middle of the view. */
function anywhere(layout: Layout, kind: Kind, { view, robots }: Asked, set: Settings): Fit {
  const starts = !!kind.ports && kind.ports(made(kind, { set })).every((p) => p.way === 'out') && ![...layout.items.values()].some((p) => p.ports.length);
  const near = starts ? out(view, START) : view;
  return { at: freeSpot(layout, robots, thingOf(kind, set, starts ? FIRST : undefined), { ...near, yaw: facing(kind, set, view) }), set };
}

/** The new thing at a free end: one with ends joins it, a machine without any stands beside whoever will work there. Null when it goes with neither. */
export function atEnd(layout: Layout, kind: Kind, to: End, { view, robots }: Pick<Asked, 'view' | 'robots'>, set: Settings = {}): Landed | null {
  const fit = kind.ports ? sided(layout, robots, kind, to, set) : to.port && !to.line && works(kind) ? besideLine(layout, robots, kind, to, view, set) : null;
  if (!fit) return null;
  const [site, id] = added(layout.site, kind, fit.at, fit.set);
  if (!kind.ports) return { ...(to.way === 'out' && kind.takes ? supplied(layout, site, to.id, kind.takes) : { site }), id };
  if (to.port) return { site, id };
  // Whoever works at the machine and has nowhere yet to bring things takes them there.
  const idle = [...layout.items.values()].filter((p) => p.it.set.at === to.id && p.it.set.to === '' && p.kind.fields.to?.type === 'item' && p.kind.fields.to.takes(kind));
  const [one] = idle, where = site.items.find((i) => i.id === id);
  return { site: idle.reduce((s, p) => changed(s, p.item.id, { set: { to: id } }), site), id, ...(one && where && { note: `${called(one.item)} now brings things to ${called(where)}.` }) };
}

/** What a click on a card does, or letting one go on the stage. */
export function landed(layout: Layout, kind: Kind, asked: Asked, own: Settings = {}): Landed {
  const set: Settings = { ...kind.fresh, ...own }, { site } = layout, { view, picked, robots, at } = asked, there = kind.single && site.items.find((i) => i.kind === kind.id);
  if (there) return { site, id: there.id };
  if (site.items.length >= FULL) return { site, id: '', note: fullNote };
  const put = (fit: Fit): Landed => { const [now, id] = added(site, kind, fit.at, fit.set); return { site: now, id }; };
  if (at) return cutIn(layout, kind, at, set) ?? put({ at, set: kind.group === 'people' ? { ...employed(layout, robots, kind, at, picked).set, ...set } : set });

  // With someone at a machine picked, their line goes on past them.
  const ends = picked.flatMap((id) => [id, layout.items.get(id)?.it.set.at]).flatMap((id) => (typeof id === 'string' ? freeEnds(layout, id) : []));
  for (const way of ['out', 'in'] as const) for (const to of ends.filter((e) => e.way === way)) {
    const joins = atEnd(layout, kind, to, asked, set);
    if (joins) return joins;
  }
  if (isHall(kind)) return put(roundAll(layout, robots, kind, view, set));
  const ring = kind.wall && kind.path ? ringRound(layout, robots, kind, view, picked, set) : null;
  if (ring) return ring;
  const wall = atWall(layout, robots, kind, view, set);
  if (wall) return put(wall);
  const work = kind.group === 'people' ? employed(layout, robots, kind, view, picked) : null;
  return put(work?.at ? { at: work.at, set: { ...work.set, ...set } } : anywhere(layout, kind, asked, set));
}
