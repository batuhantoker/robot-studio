/** The line that products ride on: rollers that carry their skids from place to place, always as high and as wide; and the room each takes up on its way. */
import { upon } from '../../frames';
import type { NumberField, Port, Solid } from '../../kind';
import { productOf } from '../../products/all';
import type { Product } from '../../products/product';
import { BODY, skidOf } from '../../products/ride';

/** From one place to the next where a unit stops once at each, how high its rollers carry, how wide it is, and how fast a unit gets to its pace (m, m/s²). */
export const LINE = { pitch: 6, high: 0.35, wide: 1, starts: 0.4 };
/** So high over the floor the 0 of what rides on it is (m). */
export const RIDES = LINE.high + BODY;
/** The air between two skids (m). */
export const AIR = 0.3;
/** How much more than itself what goes by takes up to each side and above it; the way through a door; and the closed boxes around that (m). */
const BY = { side: 0.15, high: 0.35 }, DOOR = { wide: 0.5, high: 0.55 }, ROOM = { wide: 1.4, high: 1.4 };

export interface Room {
  /** Half of its skid. */
  half: number;
  /** To each side of the middle and from the floor up. */
  passes: { side: number; high: number };
  way: { wide: number; high: number };
  box: { wide: number; high: number };
}

const kept = new WeakMap<Product, Room>(), mm = (v: number): number => +v.toFixed(3);

export function roomOf(product: Product): Room {
  const was = kept.get(product), { box: [lo, hi] } = product;
  if (was) return was;
  const wide = Math.max(2 * hi[1], -2 * lo[1], LINE.wide), high = RIDES + hi[2];
  const is: Room = { half: skidOf(product).long / 2, passes: { side: mm(wide / 2 + BY.side), high: mm(high + BY.high) }, way: { wide: mm(wide + DOOR.wide), high: mm(high + DOOR.high) }, box: { wide: mm(wide + ROOM.wide), high: mm(high + ROOM.high) } };
  kept.set(product, is);
  return is;
}

/** What a place of the line is set to: how long it is, how fast things go through it, and what is built there. */
export type LineSet = { length?: number; speed: number; product?: string };

export const lengthOf = ({ length = LINE.pitch }: Pick<LineSet, 'length'>): number => length;
export const roomIn = ({ product }: Pick<LineSet, 'product'>): Room => roomOf(productOf(product));

export const SPEED: NumberField = { type: 'number', label: 'Speed', min: 0.1, max: 0.8, step: 0.05, start: 0.6, unit: 'm/s' };

export const portOf = (way: 'in' | 'out', x: number): Port => ({ id: way, way, at: upon(LINE.high, x), width: LINE.wide, line: true });
export const bed = (long: number, x = 0): Solid => ({ part: 'rollers', shape: 'box', at: upon(0, x), size: [long, LINE.wide, LINE.high] });
