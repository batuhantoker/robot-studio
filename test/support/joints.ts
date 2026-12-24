/** What a stage must keep to whoever puts it together: ends that meet exactly or not at all, and nothing that stands in something else. */
import { alike } from '@/core/site/edit/landing/ends';
import type { Robots } from '@/core/site/edit/place';
import { type Layout, layout } from '@/core/site/layout';
import type { Solid } from '@/core/site/kind';
import { overlap } from '@/core/site/solids';
import type { Site } from '@/core/site/types';

const laid = (on: Site | Layout): Layout => ('site' in on ? on : layout(on));

/** Every joint, as the port that is left and the one that is entered. */
export function joints(on: Site | Layout): string[] {
  return [...laid(on).next].map(([from, to]) => `${from} > ${to.item}.${to.port}`).sort();
}

/** The joints whose two ends are not at the same place. */
export function loose(on: Site | Layout): string[] {
  const { items, next } = laid(on), at = (item: string, port: string) => items.get(item)!.ports.find((p) => p.id === port)!.at;
  return [...next].filter(([from, to]) => { const [item, port] = from.split('.'); return !alike(at(item, port), at(to.item, to.port)); }).map(([from]) => from);
}

/** What stands in each other by more than 2 cm: not marks, people, or what is joined; a wall has given way to what goes through it. */
export function clashes(on: Site | Layout, robots: Robots = new Map()): string[] {
  const { items, next } = laid(on), together = new Set([...next].flatMap(([from, to]) => [`${from.split('.')[0]} ${to.item}`, `${to.item} ${from.split('.')[0]}`]));
  const all = [...[...items].filter(([, p]) => p.kind.group !== 'people').map(([id, p]) => ({ id, solids: p.solids })), ...[...robots].map(([id, r]) => ({ id, solids: r.solids }))];
  const deep = (s: Solid, t: Solid) => Math.hypot(s.at.x - t.at.x, s.at.y - t.at.y) < s.size[0] + s.size[1] + t.size[0] + t.size[1] && overlap(s, t) > 0.02;
  return all.flatMap((a, i) => all.slice(0, i).filter((b) => !together.has(`${a.id} ${b.id}`) && a.solids.some((s) => b.solids.some((t) => deep(s, t)))).map((b) => `${b.id} ${a.id}`));
}
