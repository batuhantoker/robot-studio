/** All that lies loose on belts, shelves and pallets: what comes with the studio, and what stages have of their own. */
import type { OwnGoods } from './data';
import { type Loose, isRound, makes } from './make';
import { GOODS, type LooseId } from './ready';

const IDS = Object.keys(GOODS) as LooseId[], ALL = new Map<string, Loose>(IDS.map((id) => [id, makes(id, { like: id })]));

/** Those that come with the studio. */
export const looseIds = (): readonly LooseId[] => IDS;

export const looseOf = (what: unknown): Loose | undefined => ALL.get(String(what));
export const isLoose = (what: unknown): boolean => ALL.has(String(what));

/** What comes with the studio that it is like; undefined for all that doesn't lie loose. */
export const likeOf = (what: string): LooseId | undefined => ALL.get(what)?.like;

/** Whether it is round, seen from above. */
export const isDrum = (what: string): boolean => { const like = likeOf(what); return !!like && isRound(like); };

/** Whether it is a cardboard box with flaps. */
export const hasFlaps = (what: string): boolean => ['carton', 'box'].includes(likeOf(what) ?? '');

/** Whether a good is meant by that name: its own, or that of what it is like. */
export const isOne = (what: string, name: string): boolean => what === name || likeOf(what) === name;

/** Whether it goes wherever that one does: it is like it, and as large. */
export function isAs(what: string, like: LooseId): boolean {
  const its = ALL.get(what);
  return its?.like === like && its.size.every((v, k) => v === GOODS[like].size[k]);
}

/** From here on those of a stage are known as well. They stay so: one that was changed since can still lie on a belt, or come back with an undo. */
export function knowsGoods(owns: OwnGoods = {}): void {
  for (const [id, data] of Object.entries(owns)) if (!ALL.has(id)) ALL.set(id, makes(id, data));
}
