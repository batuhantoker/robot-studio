/** Changes to a site. Each returns a new site and leaves the old one as it was. */
import type { Kind } from '../kind';
import { fitting, kindOf } from '../kinds';
import type { Item, Path, Settings, Site, Spot } from '../types';

export type Patch = Partial<Pick<Item, 'at' | 'set' | 'name' | 'path'>>;

/** The settings that fit and differ from how the kind comes. */
export const differing = (kind: Kind, set: Readonly<Record<string, unknown>>): Settings =>
  Object.fromEntries(Object.keys(kind.fields).filter((k) => k in set).map((k) => [k, fitting(kind, k, set[k])] as const).filter(([k, v]) => v !== kind.fields[k].start));

/** One past the highest number its kind has had here. */
export function newId({ items }: Pick<Site, 'items'>, kind: string): string {
  const taken = items.filter((i) => i.kind === kind).map((i) => Number(i.id.slice(kind.length + 1)) || 0);
  return `${kind}-${Math.max(0, ...taken) + 1}`;
}

/** Of several looks the first that nobody has yet, else the one that comes after the last. */
function newLook({ items }: Site, { id, fields }: Kind): Settings {
  const { look } = fields;
  if (look?.type !== 'number') return {};
  const alike = items.filter((i) => i.kind === id), had = alike.map((i) => Number(i.set.look ?? look.start)), many = look.max - look.min + 1;
  const free = Array.from({ length: many }, (_, k) => look.min + k).find((k) => !had.includes(k));
  return { look: free ?? look.min + (alike.length % many) };
}

/** The site with a new item, and its id; the site as it was, and the id there, for a kind of which there is one at most. */
export function added(site: Site, kind: Kind, at: Spot, set: Settings = {}, path?: Path): [Site, string] {
  const there = kind.single && site.items.find((i) => i.kind === kind.id);
  if (there) return [site, there.id];
  const id = newId(site, kind.id);
  return [{ ...site, items: [...site.items, { id, kind: kind.id, at, set: differing(kind, { ...newLook(site, kind), ...set }), ...(path && { path }) }] }, id];
}

/** `set` names only the settings that change; an empty name takes the item's own away. */
export function changed(site: Site, id: string, { set, name, ...rest }: Patch): Site {
  return {
    ...site,
    items: site.items.map((i) => {
      const kind = i.id === id && kindOf(i.kind);
      if (!kind) return i;
      const { name: was, ...item } = i, called = name === undefined ? was : name.trim();
      return { ...item, ...rest, set: set ? differing(kind, { ...i.set, ...set }) : i.set, ...(called && { name: called }) };
    }),
  };
}

/** Without some of its items; settings that name one of them name none. */
export function without(site: Site, ids: readonly string[]): Site {
  const items = site.items.filter((i) => !ids.includes(i.id)).map((i) => {
    const lost = Object.keys(i.set).filter((k) => kindOf(i.kind)?.fields[k]?.type === 'item' && ids.includes(String(i.set[k])));
    return lost.length ? { ...i, set: Object.fromEntries(Object.entries(i.set).filter(([k]) => !lost.includes(k))) } : i;
  });
  return { ...site, items };
}

/** What the user reads for an item: the name they gave it, else its kind, with a number when there are more of them. */
export function called({ items }: Site, item: Item): string {
  const { label } = kindOf(item.kind) ?? { label: item.kind }, alike = items.filter((i) => i.kind === item.kind && !i.name);
  return item.name || (alike.length > 1 ? `${label} ${alike.indexOf(item) + 1}` : label);
}
