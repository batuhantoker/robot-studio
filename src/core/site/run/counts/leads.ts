/** Where goods go on from each thing: over a joint, or in the hands of a person or a robot that works there. */
import type { GroupId } from '../../kind';
import { type Layout, type Placed, end } from '../../layout';
import type { Settings } from '../../types';

export interface Lead {
  to: string;
  /** Who carries them there. */
  by?: string;
}

export type Leads = ReadonlyMap<string, readonly Lead[]>;

const isOf = (group: GroupId) => (p?: Placed): boolean => p?.kind.group === group;
export const isPerson = isOf('people'), isStorage = isOf('storage');
/** Units stand at a place on their line until they are done, as parts do in a machine. */
export const isMachine = (p?: Placed): boolean => isOf('machines')(p) || !!p?.kind.stops;
/** Whoever has hands. What isn't a thing of the stage is a robot, named by its key. */
export const isSomeone = (p?: Placed): boolean => !p || isPerson(p);
/** Someone has to load it: nothing leads in. */
export const isTended = (p: Placed): boolean => isMachine(p) && !!p.kind.stands && p.ports.every(({ way }) => way !== 'in');

/** What somebody is there for. */
export const jobOf = ({ items, site: { robots = [] } }: Layout, id: string): Settings => items.get(id)?.it.set ?? robots.find((r) => r.key === id)?.set ?? {};

/** The places somebody goes round, in their order: they take from the first, work at the next, and bring to the last. */
export function stopsOf(layout: Layout, id: string): string[] {
  const set = jobOf(layout, id);
  return ['from', 'at', 'to'].map((k) => String(set[k] ?? '')).filter((stop) => layout.items.has(stop));
}

export function leads(layout: Layout): Leads {
  const robots = (layout.site.robots ?? []).map((r) => r.key), all = new Map<string, Lead[]>([...layout.items.keys(), ...robots].map((id) => [id, []]));
  for (const [id, placed] of layout.items) {
    for (const p of placed.ports) {
      const to = layout.next.get(end(id, p.id));
      if (to) all.get(id)!.push({ to: to.item });
    }
  }
  for (const [by] of all) {
    if (!isSomeone(layout.items.get(by))) continue;
    const stops = stopsOf(layout, by);
    stops.slice(1).forEach((to, i) => to !== stops[i] && all.get(stops[i])!.push({ to, by }));
  }
  return all;
}

/** All that goods can come to from some things, those and whoever carries them included, the nearest first. They don't go where it is `shut`. */
export function reached(on: Leads, from: string | readonly string[], shut?: (lead: Lead, at: string) => boolean): string[] {
  const seen = new Set(typeof from === 'string' ? [from] : from);
  for (const id of seen) for (const lead of on.get(id) ?? []) if (!shut?.(lead, id)) for (const next of [lead.by, lead.to]) if (next) seen.add(next);
  return [...seen];
}
