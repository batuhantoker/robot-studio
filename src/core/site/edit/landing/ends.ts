/** The free ends of what stands there, and how something new is put to one: both ends at the same place, the same way, at the same height. */
import { into, out, turned } from '../../frames';
import type { Kind, Port } from '../../kind';
import { made } from '../../kinds';
import { type Layout, end } from '../../layout';
import type { Pose, Settings, Spot } from '../../types';
import { PAST, waysOn } from '../lines/joined';
import { type Robots, isClear, obstacles, onStage } from '../place';

/** Where a line can go on from an item, or where something can come before it. */
export interface End {
  id: string;
  /** Its port; a machine without ends has none, there the line goes on past whoever works at it. */
  port?: string;
  /** Goods come out of the item there, or go into it. */
  way: Port['way'];
  /** Where the two meet, looking the way goods go. Its height is 0 where nothing says how high goods come. */
  at: Pose;
  /** What the conveyor there hands on to the next one, besides its height. */
  like: Settings;
  /** For units, as its port is. */
  line?: true;
}

/** Where a new item stands, and with which settings. */
export interface Fit {
  at: Spot;
  set: Settings;
}

/** Ends no further apart than this are at the same place (m, rad). */
export const EXACT = 1e-9;
/** So far on a conveyor reaches for a free end by itself (m). */
const MEETS = 4;
/** What is less than this off the line of an end is on its way (m, rad), and what starts so near to it leaves no room for anything between them (m). */
const ASIDE = 0.3, ASKEW = 0.35, SHORT = 0.5;
/** The furthest a belt that leads to a machine ends before the way on from there (m). */
const LEADS = PAST + 1.5;

/** Where an item stands so that `own`, a spot in its frame, is at a spot on the stage. */
export function standAt(own: Spot, to: Spot): Spot {
  const { x, y, yaw } = out(to, into(own, { x: 0, y: 0, yaw: 0 }));
  return { x: x + 0, y: y + 0, yaw: yaw + 0 };
}

/** An end goods come in by and one they leave by, straight on from it at the same height, with how far it is between them; null for a curve or a slope. */
export function through(ports: readonly Port[]): { in: Port; out: Port; long: number } | null {
  const all = ports.filter((p) => p.way === 'in').flatMap((a) => ports.filter((p) => p.way === 'out').map((b) => ({ in: a, out: b, ...into(a.at, b.at) })));
  const on = all.find(({ x, y, yaw, ...p }) => x > 0 && Math.abs(y) < EXACT && Math.abs(yaw) < EXACT && Math.abs(p.in.at.z - p.out.at.z) < EXACT);
  return on ? { in: on.in, out: on.out, long: on.x } : null;
}

/** Its ends of one way, the one of its straight lane before those at its side. */
function endsOf(ports: readonly Port[], way: Port['way']): Port[] {
  const main = through(ports)?.[way];
  return ports.filter((p) => p.way === way).sort((a, b) => Number(b === main) - Number(a === main));
}

function freePorts({ items, next, from }: Layout, id: string, way: Port['way']): End[] {
  const thing = items.get(id), { speed, product } = thing?.it.set ?? {}, taken = way === 'out' ? next : from;
  const free = endsOf(thing?.ports ?? [], way).filter((p) => !taken.has(end(id, p.id)));
  return free.map((p) => ({ id, port: p.id, way, at: p.at, like: { width: p.width, ...(typeof speed === 'number' && { speed }), ...(p.line && { product }) }, ...(p.line && { line: p.line }) }));
}

export const allFree = (layout: Layout, way: Port['way']): End[] => [...layout.items.keys()].flatMap((id) => freePorts(layout, id, way));

/** How far a pose is straight on from another; NaN when it is off its line. */
function ahead(from: Spot, to: Spot): number {
  const { x, y, yaw } = into(from, to);
  return Math.abs(y) < ASIDE && Math.abs(yaw) < ASKEW ? x : NaN;
}

/** The way on from a machine without ends, as long as no conveyor starts there: in line with the belt that leads to it, which the machine may stand a little off. */
function pastWorker(layout: Layout, id: string): End[] {
  const [on] = waysOn(layout, id), starts = [...layout.items.values()].flatMap((p) => p.ports.filter((q) => q.way === 'in'));
  if (!on || on.port || starts.some((p) => Math.abs(ahead(on.at, p.at)) < SHORT)) return [];
  const leads = allFree(layout, 'out').filter((e) => !e.line).map((e) => ({ ...e, far: ahead(e.at, on.at) })).filter(({ at, far }) => at.z === on.at.z && far > PAST && far < LEADS).sort((a, b) => a.far - b.far)[0];
  return [{ id, way: 'out', at: leads ? { ...out(leads.at, { x: leads.far, y: 0, yaw: 0 }), z: leads.at.z } : on.at, like: leads?.like ?? {} }];
}

/** Every end of an item that nothing joins, those where a line goes on first. */
export const freeEnds = (layout: Layout, id: string): End[] => [...freePorts(layout, id, 'out'), ...pastWorker(layout, id), ...freePorts(layout, id, 'in')];

export const alike = (a: Pose, b: Pose): boolean => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 2 * EXACT && Math.abs(turned(a.yaw - b.yaw)) < EXACT;

/** The settings it takes over from the conveyor it comes to, as far as it has them. */
export function handedOn({ fields }: Kind, { at, like }: Pick<End, 'at' | 'like'>): Settings {
  return Object.fromEntries(Object.entries({ ...like, ...(at.z > 0 && { height: at.z }) }).filter(([k]) => k in fields));
}

/** Something new with one of its ends at another's, and with the length that joins it to a free end straight on, if there is one; null when it has no end for this. */
export function fitted(layout: Layout, kind: Kind, to: End, set: Settings = {}): Fit | null {
  const enters = to.way === 'out' ? 'in' : 'out', side = to.way === 'out' ? 1 : -1;
  const own = (all: Settings, way: Port['way']) => endsOf(kind.ports?.(made(kind, { set: all })) ?? [], way).find((p) => p.line === to.line)?.at;
  let all: Settings = { ...handedOn(kind, to), ...set };
  const first = own(all, enters);
  if (!first) return null;
  // The end it is entered by is at its height, but one it is left by may be higher or lower.
  if (to.at.z > 0 && first.z !== to.at.z && typeof all.height === 'number') all = { ...all, height: all.height + to.at.z - first.z };
  const stand = (s: Settings): Fit => ({ at: standAt(own(s, enters) ?? first, to.at), set: s });

  const { length } = kind.fields, onward = allFree(layout, enters).filter((e) => e.line === to.line).map((e) => ({ at: e.at, ...into(to.at, e.at) })).filter(({ y, yaw }) => Math.abs(y) < EXACT && Math.abs(yaw) < EXACT);
  const [next] = onward.map(({ at, x }) => ({ at, far: side * x })).filter(({ far }) => far > EXACT).sort((a, b) => a.far - b.far);
  if (length?.type === 'number' && next && next.far > length.min - EXACT && next.far < Math.min(MEETS, length.max) + EXACT) {
    const long = stand({ ...all, length: next.far }), other = own(long.set, enters === 'in' ? 'out' : 'in');
    if (other && alike({ ...out(long.at, other), z: other.z }, next.at)) return long;
  }
  return stand(all);
}

/** The same for what branches off or turns to one side, unless the user said to which: the side where it joins another end too, else the one where it is clear. */
export function sided(layout: Layout, robots: Robots, kind: Kind, to: End, set: Settings = {}): Fit | null {
  const { side } = kind.fields, sides = side?.type === 'choice' && !('side' in set) ? side.options.map(([s]) => ({ ...set, side: s })) : [set], fits = sides.flatMap((s) => fitted(layout, kind, to, s) ?? []);
  if (fits.length < 2) return fits[0] ?? null;
  const ends = [...allFree(layout, 'out'), ...allFree(layout, 'in')], all = fits.map((fit) => {
    const it = made(kind, { set: fit.set }), joins = (kind.ports?.(it) ?? []).flatMap((p) => ends.filter((e) => e.way !== p.way && e.line === p.line && alike(out(fit.at, p.at), e.at)).map((e) => e.id));
    return { fit, joins, clear: isClear(onStage(fit.at, kind.solids(it)), obstacles(layout, robots, onStage(fit.at, kind.opens?.(it) ?? []), new Set(joins))) };
  });
  return (all.find((o) => o.joins.length > 1) ?? all.find((o) => o.clear) ?? all[0]).fit;
}
