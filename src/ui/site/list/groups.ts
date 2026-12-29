/** The things on a stage in the groups they are listed in: lines the way parts go, then the rest by what it is. */
import { lines } from '../../../core/site/edit/lines/joined';
import { GROUPS } from '../../../core/site/kinds';
import { type Layout, onFoot } from '../../../core/site/layout';

export interface Group {
  title: string;
  ids: readonly string[];
}

/** A title for some people, trucks, and robots by their keys: "People and trucks". */
export function whoOf({ items }: Layout, ids: readonly string[]): string {
  const those = ids.map((id) => { const p = items.get(id); return !p ? 'robots' : onFoot(p) ? 'people' : 'trucks'; });
  const all = new Intl.ListFormat('en-GB').format((['people', 'trucks', 'robots'] as const).filter((w) => those.includes(w)));
  return `${all.charAt(0).toUpperCase()}${all.slice(1)}`;
}

/** The lines by the names they go by everywhere, last what stands alone. What stands longest comes first, so that a line keeps its number while others are built. */
export function linesOf(layout: Layout): Group[] {
  const age = new Map(layout.site.items.map((it, i) => [it.id, i])), first = (line: readonly string[]) => Math.min(...line.map((id) => age.get(id)!));
  const all = lines(layout).sort((a, b) => first(a) - first(b));
  return [...all.filter((l) => l.length > 1).map((ids, i) => ({ title: i ? `Line ${i + 1}` : 'Line', ids })), { title: 'On their own', ids: all.filter((l) => l.length === 1).flat() }];
}

export function groupsOf(layout: Layout): Group[] {
  const { items, site } = layout, ids = site.items.map((i) => i.id).filter((id) => items.has(id)), all = linesOf(layout);
  return [
    ...all.slice(0, -1),
    ...GROUPS.filter((g) => g.id !== 'belts' && g.id !== 'machines').map(({ id: group, label }) => {
      const own = ids.filter((id) => items.get(id)!.kind.group === group);
      return { title: group === 'people' ? whoOf(layout, own) : label, ids: own };
    }),
    ...all.slice(-1),
  ].filter((g) => g.ids.length);
}

/** Another one whenever the groups, their order or a name may be. Things that are only moved about keep it, as long as the same ends join. */
export const shapeOf = ({ site, items, next }: Layout): string => [
  ...site.items.map(({ id, name = '', set }) => `${id} ${name}${items.get(id)?.kind.group === 'people' ? JSON.stringify(set) : ''}`),
  ...[...next].map(([end, { item }]) => `${end} ${item}`),
].join('\n');
