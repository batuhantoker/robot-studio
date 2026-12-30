/** Loose goods of a stage's own: how one becomes another, wherever it is on the stage, and which of them the stage keeps. */
import { kindOf, made } from '../kinds';
import { knowsGoods, looseOf } from '../loose/all';
import type { LooseData, OwnGoods } from '../loose/data';
import { looseFrom } from '../loose/read';
import { idOf } from '../products/own/id';
import { LIMITS } from '../saved';
import type { Item, Site } from '../types';
import { differing } from './change';

/** The choices of goods that an item has, by their keys, each with what comes with the studio for it. */
export const choicesOfGoods = (kind: string): [key: string, ready: readonly string[]][] =>
  Object.entries(kindOf(kind)!.fields).flatMap(([key, f]) => (f.type === 'choice' && f.goods ? [[key, f.options.map(([id]) => id)]] : []));

/** How a good is written down on this stage; null for what doesn't lie loose. */
export function looseData({ goods = {} }: Site, what: string): LooseData | null {
  const its = looseOf(what);
  return goods[what] ?? (its ? { like: its.like } : null);
}

/** With these goods of its own. Where a stage can't keep that many, those go first that are nowhere on it, the oldest before the others. */
function withGoods({ goods: _, ...site }: Site, owns: OwnGoods): Site {
  const all = Object.entries(owns), isThere = (id: string) => site.items.some((i) => choicesOfGoods(i.kind).some(([k]) => i.set[k] === id));
  let over = all.length - LIMITS.goods;
  const kept = all.filter(([id]) => over <= 0 || isThere(id) || over-- <= 0);
  return kept.length ? { ...site, goods: Object.fromEntries(kept) } : site;
}

/** What is chosen there becomes another good. One that comes with the studio stays as it is: from now on the stage has one like it, for this thing. One of its own changes wherever it is. */
export function remade(site: Site, id: string, key: string, raw: LooseData): Site {
  const { goods: owns = {}, items } = site, item = items.find((i) => i.id === id)!, was = String(made(kindOf(item.kind)!, item).set[key]), { data } = looseFrom(raw, was), isOwn = was in owns;
  if (!data) return site;
  const there = (i: Item) => choicesOfGoods(i.kind).filter(([k]) => (i.id === id && k === key) || (isOwn && i.set[k] === was));
  // Only like one, and in nothing different from it: that one, where all of these can have it.
  const isPlain = Object.keys(data).length === 1 && items.every((i) => there(i).every(([, ready]) => ready.includes(data.like))), to = isPlain ? data.like : idOf(data);
  if (to === was) return site;
  const now: [string, LooseData][] = isPlain ? [] : [[to, data]], all = Object.entries(owns);
  knowsGoods(Object.fromEntries(now));
  const next = items.map((i) => {
    const keys = there(i), kind = kindOf(i.kind)!;
    return keys.length ? { ...i, set: differing(kind, { ...i.set, ...(!isOwn && kind.fills?.(made(kind, i).set)), ...Object.fromEntries(keys.map(([k]) => [k, to])) }) } : i;
  });
  return withGoods({ ...site, items: next }, Object.fromEntries(isOwn ? all.flatMap((own) => (own[0] === was ? now : [own])) : [...all.filter(([own]) => own !== to), ...now]));
}
