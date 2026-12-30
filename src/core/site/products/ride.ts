/** What a product rides on from one end of the line to the other: a frame of two runners with four posts, which stays under it. */
import type { GoodKind } from '../loose/ready';
import type { Product } from './product';
import { boxOf, massOf } from './steps';

/** How far apart the middles of its runners are, their profile, and how high and wide the posts on them are (m). */
export const SKID = { apart: 0.9, runner: { wide: 0.05, high: 0.1 }, posts: { high: 0.15, wide: 0.08 } } as const;
/** So high over its underside the 0 of what stands on it is (m). */
export const BODY = SKID.runner.high + SKID.posts.high;
/** It is so much longer than what it carries (m), and each metre of it weighs so much (kg). */
const MORE = 0.4, WEIGHS = 27.3;

/** Its length (m) and what it weighs (kg). */
export function skidOf({ box: [lo, hi] }: Product): { long: number; mass: number } {
  const long = +(hi[0] - lo[0] + MORE).toFixed(3);
  return { long, mass: Math.round(long * WEIGHS) };
}

const kept = new WeakMap<Product, GoodKind>();

/** One on its skid, as a good among others. */
export function ridingOf(product: Product): GoodKind {
  const was = kept.get(product);
  if (was) return was;
  const { low, high } = boxOf(product, product.steps), { long, mass } = skidOf(product), is: GoodKind = { label: product.label, size: [long, high[1] - low[1], BODY + high[2]], mass: mass + massOf(product, product.steps) };
  kept.set(product, is);
  return is;
}

/** With what is on it so far (kg). */
export const weighs = (product: Product, done: readonly string[]): number => skidOf(product).mass + massOf(product, done);
