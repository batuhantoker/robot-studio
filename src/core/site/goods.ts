/** Goods: what belts carry, machines work on, and people and robots take. */
import type { Vec3 } from '../math/linear/vec';
import { hasFlaps, looseOf } from './loose/all';
import type { GoodKind } from './loose/ready';
import { isWhole, partOf, productIn } from './products/all';
import type { ColourId } from './products/colours';
import type { Product } from './products/product';
import { ridingOf, weighs } from './products/ride';
import { doneAs } from './products/steps';
import { type Called, called, nounOf, pluralOf } from './products/words';
import type { Pose } from './types';

/** What lies loose, or what is built on a line, on its skid, or a part of that: those go only where something is made for them. */
export type GoodId = string;

export const typeOf = (what: GoodId): GoodKind => looseOf(what) ?? (isWhole(what) ? ridingOf(productIn(what)) : partOf(what));

/** One and several of them, amid a sentence: "small box", "small boxes". */
export function wordsOf(what: GoodId): Called {
  const its = looseOf(what) ?? (isWhole(what) ? productIn(what) : null), one = its ? '' : nounOf(partOf(what).label);
  return its ? called(its) : { one, many: pluralOf(one) };
}

export interface Good {
  id: string;
  what: GoodId;
  size: Vec3;
  mass: number;
  /** What has been done to it, in order: 'milled', 'sealed'. */
  done: string[];
  /** The letter on a parcel's label: where it goes. */
  to?: string;
  /** What robots have begun on it and not finished: on a unit the spots it has been welded at, by their place in the list of all, and how far each stroke of paint has come, as a share, in the colour it gets; and on a pane, how much of its glue. It goes along with it. */
  begun?: { spots?: number[]; strokes?: number[]; colour?: ColourId; glue?: number };
  /** The item that carries it; null on the floor or in a robot's hand. */
  on: string | null;
  /** The robot that holds it, by its key on the stage. */
  by: string | null;
  /** The middle of its underside, in the frame of the item that carries it, or on the stage. */
  at: Pose;
}

/** What can be told of a new one besides its kind. */
export type Like = Partial<Pick<Good, 'size' | 'mass' | 'to'>>;

/** How long a good is along a line it is turned `yaw` from. */
export const lengthAlong = ({ size: [l, w] }: Good, yaw: number): number => Math.abs(l * Math.cos(yaw)) + Math.abs(w * Math.sin(yaw));

/** What is in store has been shut before, and a unit there has come so far. */
export function inStore(good: Good, done: readonly string[] = []): Good {
  if (hasFlaps(good.what)) good.done.push('sealed');
  if (isWhole(good.what)) becomes(good, done);
  return good;
}

/** All that has been done to a unit, now. */
export function becomes(unit: Good, done: readonly string[]): void {
  [unit.done, unit.mass] = [[...done], weighs(productIn(unit.what), done)];
}

/** Another product is built now: a unit is one of those, and as far on. What had only been begun on it has to be done again. */
export function changes(unit: Good, to: Product): void {
  const from = productIn(unit.what);
  if (from === to) return;
  [unit.what, unit.size] = [to.id, [...ridingOf(to).size]];
  delete unit.begun;
  becomes(unit, doneAs(from, unit.done, to));
}

/** A new good, before it has a place; also to ask whether there is room for one like it. */
export const newGood = (what: GoodId, id = ''): Good =>
  ({ id, what, size: [...typeOf(what).size], mass: typeOf(what).mass, done: [], on: null, by: null, at: { x: 0, y: 0, z: 0, yaw: 0 } });
