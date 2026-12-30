/** Which goods a thing takes in, for one that doesn't take everything. */
import type { GoodId } from '../goods';
import type { Kind } from '../kind';
import { isAs, looseOf } from './all';

/** What is narrower would tip or fall between two rollers, or two carriers (m). */
const NARROW = 0.2;

export const isNarrow = ([l, w]: readonly number[]): boolean => Math.min(l, w) < NARROW - 1e-9;

/** One of a stage's own goes where the thing says it `carries` such; else where one goes that comes with the studio and is just as large. */
export function isTaken({ takes, carries }: Pick<Kind, 'takes' | 'carries'>, what: GoodId): boolean {
  const its = looseOf(what);
  if (!takes) return true;
  return !!its && (its.id === its.like ? takes.includes(its.like) : carries ? carries(its) : takes.some((like) => isAs(what, like)));
}
