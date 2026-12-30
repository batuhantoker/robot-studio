/** Changes to a site. Each returns a new site and leaves the old one as it was. */
import type { Kind } from '../kind';
import { fitting, kindOf, made, startOf } from '../kinds';
import { PLACE } from '../robots/fields';
import type { Item, Path, Placement, Settings, Site, Spot } from '../types';

export type Patch = Partial<Pick<Item, 'at' | 'set' | 'name' | 'path'>>;

/** The settings that fit and differ from how the kind comes. */
export const differing = (kind: Pick<Kind, 'fields'>, set: Readonly<Record<string, unknown>>): Settings =>
  Object.fromEntries(Object.keys(kind.fields).filter((k) => k in set).map((k) => [k, fitting(kind, k, set)] as const).filter(([k, v]) => v !== startOf(kind.fields[k], set)));

const numberOf = (id: string): number => Number(id.slice(id.lastIndexOf('-') + 1)) || 0;

/** One past the highest number its kind has here. */
export const newId = ({ items }: Pick<Site, 'items'>, kind: string): string =>
  `${kind}-${Math.max(0, ...items.filter((i) => i.kind === kind).map((i) => numberOf(i.id))) + 1}`;

/** Of several looks the first that nobody has yet, else the one that comes after the last. */
function newLook({ items }: Site, { id, fields }: Kind): Settings {
  const { look } = fields;
  if (look?.type !== 'number') return {};
  const alike = items.filter((i) => i.kind === id), had = alike.map((i) => Number(i.set.look ?? look.start)), many = look.max - look.min + 1;
  const free = Array.from({ length: many }, (_, k) => look.min + k).find((k) => !had.includes(k));
  return { look: free ?? look.min + (alike.length % many) };
}

/** What is built on all lines here is built on the next one too. */
function builtHere({ items }: Site, { fields }: Kind): Settings {
  const all = fields.product ? new Set(items.filter((i) => kindOf(i.kind)?.fields.product).map((i) => i.set.product)) : [], [product] = all;
  return [...all].length === 1 && product ? { product } : {};
}

/** The site with a new item, and its id; the site as it was, and the id there, for a kind of which there is one at most. */
export function added(site: Site, kind: Kind, at: Spot, set: Settings = {}, path?: Path): [Site, string] {
  const there = kind.single && site.items.find((i) => i.kind === kind.id);
  if (there) return [site, there.id];
  const id = newId(site, kind.id);
  return [{ ...site, items: [...site.items, { id, kind: kind.id, at, set: differing(kind, { ...newLook(site, kind), ...builtHere(site, kind), ...set }), ...(path && { path }) }] }, id];
}

/** A robot's place with these settings and no others. */
export function placed<T extends Pick<Placement, 'set'>>({ set: _, ...robot }: T, set: Settings): T {
  const now = differing(PLACE, set);
  return { ...robot, ...(Object.keys(now).length && { set: now }) } as T;
}

/** The name of one that is set to something else now: called after what it was set to, it is called after that. */
function follows(kind: Kind, { set, name }: Item, next: Settings): string | undefined {
  return name && kind.names?.(made(kind, { set }).set) === name ? kind.names(made(kind, { set: next }).set) : name;
}

/** An item by its id or a robot by its key. `set` names only the settings that change; an empty name takes the item's own away. */
export function changed(site: Site, id: string, { set, name, ...rest }: Patch): Site {
  return {
    ...site,
    ...(set && site.robots && { robots: site.robots.map((r) => (r.key === id ? placed(r, { ...r.set, ...set }) : r)) }),
    items: site.items.map((i) => {
      const kind = i.id === id && kindOf(i.kind);
      if (!kind) return i;
      const { name: was, ...item } = i, next = set ? differing(kind, { ...i.set, ...set }) : i.set, called = name === undefined ? follows(kind, i, next) : name.trim();
      return { ...item, ...rest, set: next, ...(called && { name: called }) };
    }),
  };
}

/** With items, by their id, and robots, by their key, at other spots. */
export function moved(site: Site, to: Readonly<Record<string, Spot>>): Site {
  const at = <T extends { at: Spot }>(o: T, id: string): T => (to[id] ? { ...o, at: to[id] } : o);
  return { ...site, items: site.items.map((i) => at(i, i.id)), ...(site.robots && { robots: site.robots.map((r) => at(r, r.key)) }) };
}

/** Settings in which each item that is named goes by another id, or isn't named any more; the same ones where nothing changes. */
export function renamed({ fields }: Pick<Kind, 'fields'>, set: Settings, to: (id: string) => string | undefined): Settings {
  const all = Object.entries(set), next = all.flatMap(([k, v]) => { const id = v && fields[k]?.type === 'item' ? to(String(v)) : v; return id === undefined ? [] : [[k, id] as const]; });
  return next.length === all.length && next.every(([, v], i) => v === all[i][1]) ? set : Object.fromEntries(next);
}

/** Without some of its items and robots, of which one always stays; settings that name one of them name none. */
export function without(site: Site, ids: readonly string[]): Site {
  const left = (id: string) => (ids.includes(id) ? undefined : id), items = site.items.filter((i) => !ids.includes(i.id)).map((i) => {
    const kind = kindOf(i.kind), set = kind ? renamed(kind, i.set, left) : i.set;
    return set === i.set ? i : { ...i, set };
  });
  const robots = site.robots?.filter((r) => !ids.includes(r.key)), stay = robots?.length ? robots : site.robots?.slice(0, 1);
  return { ...site, items, ...(stay && { robots: stay.map((r) => { const set = r.set && renamed(PLACE, r.set, left); return set === r.set ? r : placed(r, set!); }) }) };
}

/** What the user reads for an item: the name they gave it, else its kind, and from the second on its number, which it keeps when another one goes. */
export function called({ id, kind, name }: Item): string {
  const label = kindOf(kind)?.label ?? kind, n = numberOf(id);
  return name || (n > 1 ? `${label} ${n}` : label);
}
