/** What is counted on a stage: parts, parcels where nothing else comes in, or what is built on its lines where nothing else goes out. */
import { bringsOf } from '../../edit/landing/machine';
import type { Layout, Placed } from '../../layout';
import { builtAt } from '../../line/built';
import { type Called, aOf, called, capital } from '../../products/words';
import { isEnd, isStart } from './ends';
import type { Word } from './verdict';

export const PART: Called = { one: 'part', many: 'parts' }, PARCEL: Called = { one: 'parcel', many: 'parcels' };
/** What is brought for something that is built, and what is built where that isn't always the same. */
const PIECE: Called = { one: 'piece', many: 'pieces' }, PRODUCT: Called = { one: 'product', many: 'products' };

/** "3 cars". */
export const counted = (n: number, { one, many }: Called): string => `${n} ${n === 1 ? one : many}`;

const isOnLine = ({ ports }: Placed): boolean => ports.some((p) => p.line);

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

export function unitOf(layout: Layout): Called {
  const outs = outsOf(layout), all = outs.length ? outs : [...layout.items].filter(([, p]) => p.ports.length).map(([id]) => id);
  if (!all.length || !all.every((id) => isOnLine(layout.items.get(id)!))) return isPost(layout) ? PARCEL : PART;
  const [first, ...more] = all.map((id) => builtAt(layout, id));
  return more.some((p) => p !== first) ? PRODUCT : called(first);
}

/** What goes through one thing there, or what a robot does its job on. */
export function unitAt(layout: Layout, id: string): Called {
  const { items, site: { robots } } = layout, its = items.has(id) ? id : String(robots?.find((r) => r.key === id)?.set?.on), there = items.get(its);
  if (there?.kind.brings) return PIECE;
  return there && isOnLine(there) ? called(builtAt(layout, its)) : isPost(layout) ? PARCEL : PART;
}

/** But for the names of what they come from and go to, "Parts in" and "Parts out". */
const inParcels = (text: string): string => text.replace(/\b([Pp])art(s?)\b(?! (?:in|out)\b)/g, '$1arcel$2');

/** On a line for something that is built: what is said of parts, and where it comes in and goes out. */
const NAMES: Readonly<Record<string, string>> = { 'Parts in': 'Line start', 'Parts out': 'Line end' };
function inProducts(text: string, unit: Called): string {
  const said = text.replace(/\b(a )?([Pp])art(s?)\b/g, (_, a: string | undefined, p: string, s: string) => { const word = a ? aOf(unit) : s ? unit.many : unit.one; return p === 'P' ? capital(word) : word; });
  return said.replace(' at the start of a belt', ' where the line begins');
}

/** What is said of parts, said of what the stage is about instead, unless it is about something else that is there. */
export function inUnits(layout: Layout, words: Word[]): Word[] {
  const isOther = (id: string) => { const there = layout.items.get(id); return !!there && !isOnLine(there); }, unit = unitOf(layout);
  if (unit === PARCEL) return words.map((w) => (typeof w === 'string' ? inParcels(w) : w));
  if (unit === PART || words.some((w) => typeof w === 'object' && 'thing' in w && isOther(w.thing))) return words;
  return words.map((w) => (typeof w === 'string' ? inProducts(w, unit) : 'name' in w ? { name: NAMES[w.name] ?? w.name } : w));
}
