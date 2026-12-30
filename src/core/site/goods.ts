/** Goods: what belts carry, machines work on, and people and robots take. */
import type { Vec3 } from '../math/linear/vec';
import { isWhole, partOf, productIn } from './products/all';
import type { ColourId } from './products/colours';
import type { Product } from './products/product';
import { ridingOf, weighs } from './products/ride';
import { doneAs } from './products/steps';
import type { Pose } from './types';

export interface GoodKind {
  label: string;
  /** Length, width and height (m), upright as it rides. */
  size: Vec3;
  /** kg. */
  mass: number;
  /** So that a magnet holds it. */
  steel?: boolean;
}

/** What lies loose on belts, shelves and pallets. */
export const GOODS = {
  carton: { label: 'Carton', size: [0.5, 0.4, 0.3], mass: 6 },
  box: { label: 'Small box', size: [0.3, 0.2, 0.15], mass: 2 },
  tote: { label: 'Tote', size: [0.6, 0.4, 0.22], mass: 6 },
  blank: { label: 'Metal block', size: [0.12, 0.05, 0.06], mass: 1 },
  bar: { label: 'Round bar', size: [0.054, 0.054, 0.1], mass: 1.8, steel: true },
  parcel: { label: 'Parcel', size: [0.4, 0.3, 0.18], mass: 4 },
} satisfies Record<string, GoodKind>;

export type LooseId = keyof typeof GOODS;
/** One of those, or what is built on a line, on its skid, or a part of that: they go only where something is made for them. */
export type GoodId = string;

export const isLoose = (what: string): what is LooseId => what in GOODS;
export const typeOf = (what: GoodId): GoodKind => (isLoose(what) ? GOODS[what] : isWhole(what) ? ridingOf(productIn(what)) : partOf(what));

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
  if (good.what === 'carton' || good.what === 'box') good.done.push('sealed');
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
