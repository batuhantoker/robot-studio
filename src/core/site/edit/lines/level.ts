/** Heights along a line: an end takes over another's, and everything joined on its level goes along, up to the next slope. */
import type { Kind } from '../../kind';
import { made } from '../../kinds';
import { type Joint, type Layout, type Placed, end } from '../../layout';
import type { Settings } from '../../types';
import { neat } from '../snap/grid';

/** So near two heights are the same (m). */
export const SAME = 1e-9;

export const partner = ({ next, from }: Layout, item: string, port: string): Joint | undefined => next.get(end(item, port)) ?? from.get(end(item, port));

const heights = (kind: Kind, set: Settings): Map<string, number> => new Map((kind.ports?.(made(kind, { set })) ?? []).map((p) => [p.id, p.at.z]));

interface Bend {
  field: string;
  port: string;
}

const bends = new WeakMap<Kind, Bend | null>();

/** For a slope: the setting that lifts one of its ends without the other, and which end that is. */
function bendOf(kind: Kind): Bend | null {
  const known = bends.get(kind);
  if (known !== undefined) return known;
  const was = heights(kind, {}), found = Object.entries(kind.fields).flatMap(([field, f]) => {
    if (f.type !== 'number' || field === 'height') return [];
    // Either way, for one of them may be past a limit.
    return [f.start - f.step, f.start + f.step].flatMap((v): Bend[] => {
      const lifted = [...heights(kind, { [field]: v })].filter(([id, z]) => Math.abs(z - was.get(id)!) > SAME);
      return lifted.length && lifted.length < was.size ? [{ field, port: lifted[0][0] }] : [];
    });
  })[0] ?? null;
  bends.set(kind, found);
  return found;
}

/** The settings that bring ends of a thing to these heights, by its own height and on a slope by its rise; null when it can't be. */
function raised({ kind, it }: Placed, to: ReadonlyMap<string, number>): Settings | null {
  const bend = to.size > 1 ? bendOf(kind) : null, set: Record<string, number> = {};
  // Where a limit cuts one step short, the next one makes up for it.
  for (let i = 0; i < 4; i++) {
    const now = heights(kind, { ...it.set, ...set }), off = [...to].filter(([id, z]) => Math.abs(z - now.get(id)!) > SAME);
    if (!off.length) return set;
    const [id, z] = off.find(([o]) => o !== bend?.port) ?? off[0], field = id === bend?.port ? bend.field : 'height', was = set[field] ?? it.set[field];
    if (typeof was !== 'number') return null;
    set[field] = neat(was + z - now.get(id)!);
  }
  return null;
}

/** What has to change on a thing by itself for one of its ends to get to a height, while the ends that are joined stay at theirs; null when it can't. */
export const lifted = (layout: Layout, id: string, port: string, z: number): Settings | null => {
  const p = layout.items.get(id)!, stay = p.ports.filter((q) => q.id !== port && partner(layout, id, q.id));
  return raised(p, new Map([[port, z], ...stay.map((q) => [q.id, q.at.z] as const)]));
};

/** An end that is to be at another height. */
export interface Wanted {
  item: string;
  port: string;
  z: number;
}

/**
 * New settings for all that has to change so that ends get their heights: the things themselves, and what is joined to them `among`
 * these, up to the next slope, which takes up the difference. `first` keeps its shape as long as nothing hangs on its other ends.
 * What can't follow stays as it is, and is told to `fails`.
 */
function passed(layout: Layout, wanted: readonly Wanted[], among: ReadonlySet<string>, fails: () => void, first?: string): Map<string, Settings> {
  const sets = new Map<string, Settings>(), to = [...wanted];
  for (const { item, port, z } of to) {
    const p = layout.items.get(item)!, known = sets.get(item);
    if (known) {
      if (Math.abs(heights(p.kind, { ...p.it.set, ...known }).get(port)! - z) > SAME) fails();
      continue;
    }
    const others = p.ports.filter((q) => q.id !== port), led = others.flatMap((q) => {
      const other = partner(layout, item, q.id);
      return other && among.has(other.item) ? [{ q, other }] : [];
    });
    const stay = item === first ? led.map(({ q }) => q) : others;
    const set = (stay.length && bendOf(p.kind) && raised(p, new Map([[port, z], ...stay.map((q) => [q.id, q.at.z] as const)]))) || raised(p, new Map([[port, z]]));
    if (!set) {
      fails();
      continue;
    }
    sets.set(item, set);
    const now = heights(p.kind, { ...p.it.set, ...set });
    for (const { q, other } of led) if (Math.abs(now.get(q.id)! - q.at.z) > SAME) to.push({ item: other.item, port: other.port, z: now.get(q.id)! });
  }
  return sets;
}

/** For an end that takes over a height, with everything held together with it; null when one of them can't follow. */
export function levelled(layout: Layout, to: Wanted, among: ReadonlySet<string>): Map<string, Settings> | null {
  let all = true;
  const sets = passed(layout, [to], among, () => { all = false; }, to.item);
  return all ? sets : null;
}

/** For the ends that led on from a piece whose height was changed; what can't follow is no longer joined then. */
export const followed = (layout: Layout, to: readonly Wanted[], among: ReadonlySet<string>): Map<string, Settings> => passed(layout, to, among, () => {});
