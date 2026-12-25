/** Where goods go on from each thing: over a joint, or in the hands of someone who works there. */
import type { GroupId } from '../../kind';
import { type Layout, type Placed, end } from '../../layout';

export interface Lead {
  to: string;
  /** Who carries them there. */
  by?: string;
}

export type Leads = ReadonlyMap<string, readonly Lead[]>;

const isOf = (group: GroupId) => ({ kind }: Placed): boolean => kind.group === group;
export const isPerson = isOf('people'), isStorage = isOf('storage'), isMachine = isOf('machines');
/** Someone has to load it: nothing leads in. */
export const isTended = (p: Placed): boolean => isMachine(p) && !!p.kind.stands && p.ports.every(({ way }) => way !== 'in');

/** The places a person goes round, in their order: they take from the first, work at the next, and bring to the last. */
export const stopsOf = (layout: Layout, { it: { set } }: Placed): string[] =>
  ['from', 'at', 'to'].map((k) => String(set[k] ?? '')).filter((id) => layout.items.has(id));

export function leads(layout: Layout): Leads {
  const all = new Map<string, Lead[]>([...layout.items.keys()].map((id) => [id, []]));
  for (const [id, placed] of layout.items) {
    for (const p of placed.ports) {
      const to = layout.next.get(end(id, p.id));
      if (to) all.get(id)!.push({ to: to.item });
    }
    if (!isPerson(placed)) continue;
    const stops = stopsOf(layout, placed);
    stops.slice(1).forEach((to, i) => to !== stops[i] && all.get(stops[i])!.push({ to, by: id }));
  }
  return all;
}

/** All that goods can come to from some things, those and whoever carries them included, the nearest first. They don't go where it is `shut`. */
export function reached(on: Leads, from: string | readonly string[], shut?: (lead: Lead, at: string) => boolean): string[] {
  const seen = new Set(typeof from === 'string' ? [from] : from);
  for (const id of seen) for (const lead of on.get(id) ?? []) if (!shut?.(lead, id)) for (const next of [lead.by, lead.to]) if (next) seen.add(next);
  return [...seen];
}
