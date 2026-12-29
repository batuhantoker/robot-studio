/** What is counted on a stage: parts, parcels where nothing else comes in, or cars where nothing else goes out, and the panels that come for them. */
import { bringsOf } from '../../edit/landing/machine';
import type { Layout, Placed } from '../../layout';
import { isEnd, isStart } from './ends';
import type { Word } from './verdict';

export type Unit = 'part' | 'parcel' | 'car' | 'panel';

/** "3 cars". */
export const counted = (n: number, unit: Unit): string => `${n} ${unit}${n === 1 ? '' : 's'}`;

const hasCars = ({ ports }: Placed): boolean => ports.some((p) => p.cars);

/** Where goods are done with: at the end of a line, or in what holds them while they are worked on. */
export const outsOf = (layout: Layout): string[] => [...layout.items].filter(([id, p]) => isEnd(layout, id) || (p.kind.surface && !p.ports.length)).map(([id]) => id);

const kept = new WeakMap<Layout, boolean>();

/** Whether all that comes in are parcels: at the start of conveyors, and on what robots and people take things from. */
function isPost(layout: Layout): boolean {
  const was = kept.get(layout);
  if (was !== undefined) return was;
  const { items, site: { robots = [] } } = layout, all = [...items.values()], from = [...robots.map((r) => r.set?.from), ...all.filter((p) => p.kind.group === 'people').map((p) => p.it.set.from)];
  const come = all.flatMap((p) => (isStart(p) ? [bringsOf(p)] : from.includes(p.item.id) ? (p.kind.stock?.(p.it) ?? []).map((g) => g.what) : [])), is = come.length > 0 && come.every((what) => what === 'parcel');
  kept.set(layout, is);
  return is;
}

export function unitOf(layout: Layout): Unit {
  const outs = outsOf(layout).map((id) => layout.items.get(id)!), all = outs.length ? outs : [...layout.items.values()].filter((p) => p.ports.length);
  return all.length && all.every(hasCars) ? 'car' : isPost(layout) ? 'parcel' : 'part';
}

/** What goes through one thing there, or what a robot does its job on. */
export function unitAt(layout: Layout, id: string): Unit {
  const { items, site: { robots } } = layout, there = items.get(id) ?? items.get(String(robots?.find((r) => r.key === id)?.set?.on));
  return there?.kind.panels ? 'panel' : there && hasCars(there) ? 'car' : isPost(layout) ? 'parcel' : 'part';
}

/** But for the names of what they come from and go to, "Parts in" and "Parts out". */
const inParcels = (text: string): string => text.replace(/\b([Pp])art(s?)\b(?! (?:in|out)\b)/g, '$1arcel$2');
const inCars = (text: string): string => text.replace(/\b([Pp])art(s?)\b/g, (_, p: string, s: string) => `${p === 'P' ? 'C' : 'c'}ar${s}`).replace(' a belt', ' their line');

/** What is said of parts, said of parcels or cars where the stage is about those, unless it is about something else that is there. */
export function inUnits(layout: Layout, words: Word[]): Word[] {
  const isOther = (id: string) => { const there = layout.items.get(id); return !!there && !hasCars(there); }, unit = unitOf(layout);
  if (unit === 'parcel') return words.map((w) => (typeof w === 'string' ? inParcels(w) : w));
  if (unit === 'part' || words.some((w) => typeof w === 'object' && 'thing' in w && isOther(w.thing))) return words;
  return words.map((w) => (typeof w === 'string' ? inCars(w) : 'name' in w ? { name: inCars(w.name) } : w));
}
