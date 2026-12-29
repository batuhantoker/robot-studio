/** What a stage makes and counts: parts, or cars where nothing else goes out. */
import type { Layout, Placed } from '../../layout';
import { isEnd } from './ends';
import type { Word } from './verdict';

export type Unit = 'part' | 'car';

const hasCars = ({ ports }: Placed): boolean => ports.some((p) => p.cars);

/** Where goods are done with: at the end of a line, or in what holds them while they are worked on. */
export const outsOf = (layout: Layout): string[] => [...layout.items].filter(([id, p]) => isEnd(layout, id) || (p.kind.surface && !p.ports.length)).map(([id]) => id);

export function unitOf(layout: Layout): Unit {
  const outs = outsOf(layout).map((id) => layout.items.get(id)!), all = outs.length ? outs : [...layout.items.values()].filter((p) => p.ports.length);
  return all.length && all.every(hasCars) ? 'car' : 'part';
}

const inCars = (text: string): string => text.replace(/\b([Pp])art(s?)\b/g, (_, p: string, s: string) => `${p === 'P' ? 'C' : 'c'}ar${s}`).replace(' a belt', ' their line');

/** What is said of parts, said of cars where the stage makes those, unless it is about something else that is there. */
export function inUnits(layout: Layout, words: Word[]): Word[] {
  const isOther = (id: string) => { const there = layout.items.get(id); return !!there && !hasCars(there); };
  if (unitOf(layout) === 'part' || words.some((w) => typeof w === 'object' && 'thing' in w && isOther(w.thing))) return words;
  return words.map((w) => (typeof w === 'string' ? inCars(w) : 'name' in w ? { name: inCars(w.name) } : w));
}
