/** What is counted on a stage: parts, parcels where nothing else comes in, or what is built on its lines where nothing else goes out. */
import { bringsOf } from '../../edit/landing/machine';
import type { Layout, Placed } from '../../layout';
import { builtAt } from '../../line/built';
import { likeOf, looseOf } from '../../loose/all';
import { isOwn } from '../../products/own/id';
import { type Called, PART, aOf, called, capital } from '../../products/words';
import { isEnd, isStart } from './ends';
import type { Word } from './verdict';

export const PARCEL: Called = { one: 'parcel', many: 'parcels' };
/** What is brought for something that is built, and what is built where that isn't always the same. */
const PIECE: Called = { one: 'piece', many: 'pieces' }, PRODUCT: Called = { one: 'product', many: 'products' };

const isOnLine = ({ ports }: Placed): boolean => ports.some((p) => p.line);

/** Where goods are done with: at the end of a line, or in what holds them while they are worked on. */
export const outsOf = (layout: Layout): string[] => [...layout.items].filter(([id, p]) => isEnd(layout, id) || (p.kind.surface && !p.ports.length)).map(([id]) => id);

const kept = new WeakMap<Layout, Called>();

/** What all is called that comes in, at the start of conveyors and on what robots and people take things from: parcels, or by the name of a stage's own where nothing else comes. */
function comesAs(layout: Layout): Called {
  const was = kept.get(layout);
  if (was !== undefined) return was;
  const { items, site: { robots = [] } } = layout, all = [...items.values()], from = [...robots.map((r) => r.set?.from), ...all.filter((p) => p.kind.group === 'people').map((p) => p.it.set.from)];
  const come = new Set(all.flatMap((p) => (isStart(p) ? [String(bringsOf(p))] : from.includes(p.item.id) ? (p.kind.stock?.(p.it) ?? []).map((g) => g.what) : []))), [one] = come;
  const own = come.size === 1 && isOwn(one) && looseOf(one), is = own ? called(own) : come.size && [...come].every((what) => likeOf(what) === 'parcel') ? PARCEL : PART;
  kept.set(layout, is);
  return is;
}

export function unitOf(layout: Layout): Called {
  const outs = outsOf(layout), all = outs.length ? outs : [...layout.items].filter(([, p]) => p.ports.length).map(([id]) => id);
  if (!all.length || !all.every((id) => isOnLine(layout.items.get(id)!))) return comesAs(layout);
  const [first, ...more] = all.map((id) => builtAt(layout, id));
  return more.some((p) => p !== first) ? PRODUCT : called(first);
}

/** What goes through one thing there, or what a robot does its job on. */
export function unitAt(layout: Layout, id: string): Called {
  const { items, site: { robots } } = layout, its = items.has(id) ? id : String(robots?.find((r) => r.key === id)?.set?.on), there = items.get(its);
  if (there?.kind.brings) return PIECE;
  return there && isOnLine(there) ? called(builtAt(layout, its)) : comesAs(layout);
}

/** What is said of parts, said of `unit`. */
const told = (text: string, unit: Called, parts: RegExp): string =>
  text.replace(parts, (_, a: string | undefined, p: string, s: string) => { const word = a ? aOf(unit) : s ? unit.many : unit.one; return p === 'P' ? capital(word) : word; });

/** But for the names of what they come from and go to, "Parts in" and "Parts out". */
const inLoose = (text: string, unit: Called): string => told(text, unit, /\b(a )?([Pp])art(s?)\b(?! (?:in|out)\b)/g);

/** On a line for something that is built: what is said of parts, and where it comes in and goes out. */
const NAMES: Readonly<Record<string, string>> = { 'Parts in': 'Line start', 'Parts out': 'Line end' };
const inProducts = (text: string, unit: Called): string => told(text, unit, /\b(a )?([Pp])art(s?)\b/g).replace(' at the start of a belt', ' where the line begins');

/** What is said of parts, said of what the stage is about instead, unless it is about something else that is there. */
export function inUnits(layout: Layout, words: Word[]): Word[] {
  const isOther = (id: string) => { const there = layout.items.get(id); return !!there && !isOnLine(there); }, unit = unitOf(layout);
  if (unit === PART) return words;
  if (unit === kept.get(layout)) return words.map((w) => (typeof w === 'string' ? inLoose(w, unit) : w));
  if (words.some((w) => typeof w === 'object' && 'thing' in w && isOther(w.thing))) return words;
  return words.map((w) => (typeof w === 'string' ? inProducts(w, unit) : 'name' in w ? { name: NAMES[w.name] ?? w.name } : w));
}
