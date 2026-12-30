/** Which things belong together: joined end to end, or by someone who carries from one to the other. And where a line goes on. */
import { out } from '../../frames';
import type { Kind } from '../../kind';
import { type Layout, type Placed, end } from '../../layout';
import type { Pose } from '../../types';

/** What conveyors join to one of these, themselves included, whatever way it leads. */
export function joined({ items, next, from }: Layout, ids: readonly string[]): Set<string> {
  const seen = new Set<string>(), visit = (id: string): void => {
    const thing = seen.has(id) ? undefined : items.get(id);
    if (!thing) return;
    seen.add(id);
    for (const p of thing.ports) for (const to of [next, from]) {
      const other = to.get(end(id, p.id));
      if (other) visit(other.item);
    }
  };
  ids.forEach(visit);
  return seen;
}

/** Goods come to it and leave it again. */
const works = (kind: Kind): boolean => kind.group === 'belts' || kind.group === 'machines';

/** Where goods go from each thing: over a joint, or in the hands of a person who takes them `from` there, `at` a machine, `to` another place. */
function leads({ items, next }: Layout): Map<string, string[]> {
  const to = new Map([...items].filter(([, p]) => works(p.kind)).map(([id]) => [id, [] as string[]]));
  const add = (a: unknown, b: unknown) => a !== b && to.has(String(b)) && to.get(String(a))?.push(String(b));
  for (const [id, { ports, kind, it }] of items) {
    for (const p of ports) add(id, next.get(end(id, p.id))?.item);
    if (kind.group !== 'people') continue;
    const stops = ['from', 'at', 'to'].map((k) => it.set[k]).filter(Boolean);
    stops.slice(1).forEach((s, i) => add(stops[i], s));
  }
  return to;
}

/** The lines on a stage, each in the order goods go through it; what stands on its own is a line of one. */
export function lines(layout: Layout): string[][] {
  const to = leads(layout), into = new Map([...to.keys()].map((id) => [id, [] as string[]]));
  for (const [id, all] of to) for (const b of all) into.get(b)!.push(id);
  const seen = new Set<string>(), found: string[][] = [];
  const collect = (id: string, line: string[]): string[] => {
    if (seen.has(id)) return line;
    seen.add(id);
    line.push(id);
    for (const o of [...to.get(id)!, ...into.get(id)!]) collect(o, line);
    return line;
  };
  for (const id of to.keys()) if (!seen.has(id)) found.push(collect(id, []));
  return found.map((line) => {
    // From what nothing leads to, or from anywhere in a ring; a thing comes once all before it have.
    const order: string[] = [], left = new Set(line);
    while (left.size) {
      const ready = [...left].filter((id) => into.get(id)!.every((b) => !left.has(b)));
      const [first] = ready.length ? ready.sort((a, b) => near(order, into, b) - near(order, into, a)) : left;
      left.delete(first);
      order.push(first);
    }
    return order;
  });
}

/** How late in the order the last one before it came: a branch is followed to its end before the next. */
const near = (order: string[], into: ReadonlyMap<string, string[]>, id: string): number => Math.max(-1, ...into.get(id)!.map((b) => order.indexOf(b)));

/** Where a line goes on. */
export interface WayOn {
  /** The start of what comes next, which goes the way it looks. */
  at: Pose;
  /** The free outlet it starts from; without one it starts past the place where someone stands to work. */
  port?: string;
  width?: number;
}

/** From the place someone works at to the ends of the belts beside it (m), and how far off to its side an end still leads there. */
export const PAST = 0.6;
const NEAR = 1.5, ASIDE = 0.3;

/** Every way on from a thing: its free outlets, or for a machine without ends the far side of whoever works at it. */
export function waysOn(layout: Layout, id: string): WayOn[] {
  const thing = layout.items.get(id);
  if (!thing) return [];
  const outlets = thing.ports.filter((p) => p.way === 'out');
  if (thing.ports.length) return outlets.filter((p) => !layout.next.has(end(id, p.id))).map((p) => ({ at: p.at, port: p.id, width: p.width }));
  return thing.kind.group === 'machines' ? pastWorker(layout, thing) : [];
}

function pastWorker(layout: Layout, { item, kind, it }: Placed): WayOn[] {
  const [own] = kind.stands?.(it) ?? [];
  if (!own) return [];
  const stand = out(item.at, own), before = [...layout.items].flatMap(([id, { ports }]) => ports.filter((p) => p.way === 'out' && !p.line && !layout.next.has(end(id, p.id))));
  const come = before.map(({ at }) => {
    const c = Math.cos(at.yaw), s = Math.sin(at.yaw), dx = stand.x - at.x, dy = stand.y - at.y;
    return { at, ahead: c * dx + s * dy, aside: Math.abs(c * dy - s * dx) };
  }).filter((p) => p.ahead > 0 && p.ahead < NEAR && p.aside < ASIDE).sort((a, b) => a.ahead - b.ahead)[0];
  // To the right of whoever faces its door, when nothing leads there.
  const yaw = come?.at.yaw ?? stand.yaw - Math.PI / 2;
  return [{ at: { ...out({ x: stand.x, y: stand.y, yaw }, { x: PAST, y: 0, z: come?.at.z ?? 0, yaw: 0 }) } }];
}
