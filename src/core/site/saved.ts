/** Reads a site that was saved or sent, by this version or another: what it doesn't know or can't be is left out. */
import { differing, newId, placed } from './edit/change';
import { inNewNames } from './file/older';
import { isObject } from './file/words';
import { isBuilt } from './file/write';
import type { Kind } from './kind';
import { kindOf } from './kinds';
import { knowsGoods } from './loose/all';
import type { LooseData } from './loose/data';
import { looseFrom } from './loose/read';
import { knows, products } from './products/all';
import type { OwnData } from './products/own/data';
import { idOf, isOwn } from './products/own/id';
import { ownFrom } from './products/own/read';
import { PLACE, WEARS } from './robots/fields';
import type { Item, Path, Placement, Settings, Site, Spot } from './types';

/** Nobody builds a site like this by hand; a link might ask for it. */
export const LIMITS = { items: 400, robots: 16, products: 12, goods: 12, corners: 64, far: 500, name: 60, /** Of all paths together (m). */ long: 1000 };

const within = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= LIMITS.far;
const named = (v: unknown): string => (typeof v === 'string' ? v.trim().slice(0, LIMITS.name) : '');

const spotOf = (v: unknown): Spot | null => (isObject(v) && within(v.x) && within(v.y) && within(v.yaw) ? { x: v.x, y: v.y, yaw: v.yaw } : null);

function pathOf(v: unknown): Path | undefined {
  const ok = Array.isArray(v) && v.length > 1 && v.length <= LIMITS.corners && v.every((p) => Array.isArray(p) && p.length === 2 && p.every(within));
  return ok ? v.map(([x, y]) => [x, y] as const) : undefined;
}

const longOf = (path: Path): number => path.reduce((sum, [x, y], i) => sum + (i ? Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) : 0), 0);

/** Settings without those that name an item which isn't there, or which the field doesn't take. */
function known(items: readonly Item[], { fields }: Pick<Kind, 'fields'>, set: Settings): Settings {
  const ok = ([k, v]: [string, unknown]) => {
    const f = fields[k], to = f.type === 'item' && kindOf(items.find((i) => i.id === v)?.kind ?? '');
    return f.type !== 'item' || (!!to && f.takes(to));
  };
  return Object.fromEntries(Object.entries(set).filter(ok));
}

function robotsOf(raw: unknown, items: readonly Item[]): Placement[] {
  const all = (Array.isArray(raw) ? raw : []).slice(0, LIMITS.robots).flatMap((r): Placement[] => {
    const at = isObject(r) ? spotOf(r.at) : null;
    if (!at || !isObject(r) || typeof r.key !== 'string' || !/^[a-z]{1,8}\d{0,3}$/.test(r.key)) return [];
    const name = typeof r.entry === 'string' && r.entry.length < 300 ? r.entry : '', [entry, tool] = isBuilt(name) ? [name] : name.split(WEARS);
    return [placed<Placement>({ key: r.key, ...(entry && { entry }), at }, known(items, PLACE, differing(PLACE, { ...(tool && { tool }), ...(isObject(r.set) && r.set) })))];
  });
  return all.filter((r, i) => all.findIndex((o) => o.key === r.key) === i);
}

/** Its own products or goods, and what each that was named there is called now: that is worked out anew, as it says what one is made of. */
function ownsOf<T extends OwnData | LooseData>(raw: unknown, most: number, from: (its: unknown, was: string) => { data: T | null }): { owns: Record<string, T>; now: ReadonlyMap<unknown, string> } {
  const all = Object.entries(isObject(raw) ? raw : {}).slice(0, most).flatMap(([was, its]): [string, string, T][] => {
    const { data } = from(its, was);
    return data ? [[was, idOf(data), data]] : [];
  });
  return { owns: Object.fromEntries(all.map(([, id, data]) => [id, data])), now: new Map(all.map(([was, id]) => [was, id])) };
}

export function readSite(kept: unknown): Site | null {
  const raw = inNewNames(kept);
  if (!isObject(raw) || !Array.isArray(raw.items)) return null;
  const items: Item[] = [], built = ownsOf(raw.products, LIMITS.products, (its, was) => ownFrom(its, products(), was)), goods = ownsOf(raw.goods, LIMITS.goods, looseFrom);
  knows(built.owns);
  knowsGoods(goods.owns);
  /** By the names that its own things have now; one that isn't there leaves the setting as it comes. */
  const renamed = ({ fields }: Kind, set: Record<string, unknown>) => Object.fromEntries(Object.entries(set).flatMap(([k, v]) => {
    const f = fields[k], all = k === 'product' ? built : f?.type === 'choice' && f.goods ? goods : null, id = all?.now.get(v) ?? v;
    return all && isOwn(String(id)) && !(String(id) in all.owns) ? [] : [[k, id]];
  }));
  let long = 0;
  for (const v of raw.items.slice(0, LIMITS.items)) {
    const kind = isObject(v) && typeof v.kind === 'string' ? kindOf(v.kind) : undefined, at = isObject(v) ? spotOf(v.at) : null;
    if (!kind || !at || (kind.single && items.some((i) => i.kind === kind.id))) continue;
    const right = typeof v.id === 'string' && v.id.startsWith(`${kind.id}-`) && /^[1-9]\d{0,5}$/.test(v.id.slice(kind.id.length + 1)) && !items.some((i) => i.id === v.id);
    const name = named(v.name), path = kind.path && pathOf(v.path);
    if ((long += path ? longOf(path) : 0) > LIMITS.long) break;
    items.push({ id: right ? v.id : newId({ items }, kind.id), kind: kind.id, at, set: isObject(v.set) ? differing(kind, renamed(kind, v.set)) : {}, ...(name && { name }), ...(path && { path }) });
  }
  const robots = robotsOf(raw.robots, items);
  return {
    id: named(raw.id) || 'stage', name: named(raw.name) || 'My stage', items: items.map((i) => ({ ...i, set: known(items, kindOf(i.kind)!, i.set) })),
    ...(robots.length && { robots }), ...(Object.keys(built.owns).length && { products: built.owns }), ...(Object.keys(goods.owns).length && { goods: goods.owns }),
  };
}
