/** Where parcels go: a letter on the label of each, for the exit of a sorter that it leaves by. */
import type { Good, Like } from '../goods';
import { type Layout, end } from '../layout';
import { looseOf } from '../loose/all';
import { sized } from './sizes';

export const LETTERS: readonly string[] = [...'ABCDEFGHIJKL'];
/** So many destinations there are where nothing sorts them. */
const FEW = 4;

const kept = new WeakMap<Layout, readonly string[]>();

/** Where they can be going on a stage: wherever something on it sends them, as long as that leads on. */
export function destinations(layout: Layout): readonly string[] {
  const was = kept.get(layout);
  if (was) return was;
  const sent = [...layout.items].flatMap(([id, { kind, it }]) => (kind.sorts?.(it) ?? []).filter(([port]) => layout.next.has(end(id, port))).map(([, letter]) => letter));
  const all = LETTERS.filter((letter) => sent.includes(letter)), now = all.length ? all : LETTERS.slice(0, FEW);
  kept.set(layout, now);
  return now;
}

/** A new good as it comes: how large a parcel is and where it goes is left to chance, unless it is told. */
export function posted(good: Good, layout: Layout, chance: () => number, like: Like = {}): Good {
  const its = looseOf(good.what);
  if (its?.like !== 'parcel') return good;
  if (its.varies && !like.size) sized(good, chance());
  const all = destinations(layout);
  return Object.assign(good, { to: all[Math.floor(chance() * all.length)] }, like);
}
