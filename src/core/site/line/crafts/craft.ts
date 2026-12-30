/** What robots do to a product thing by thing: spot by spot, stroke by stroke, or part by part. */
import type { Vec3 } from '../../../math/linear/vec';
import type { Good } from '../../goods';
import type { Product } from '../../products/product';
import { capital } from '../../products/words';
import type { Mate } from '../../run/behaviour';

export interface Craft {
  does: Mate['does'];
  /** What it is done to. */
  product: Product;
  /** Where on it each of them is done, in its own frame. */
  readonly at: readonly Vec3[];
  /** Those of one seam are done one right after the other. */
  seam(i: number): string;
  /** Whether it has been done to a unit. */
  has(unit: Good, i: number): boolean;
  /** Whether it can be done to a unit as that is now, and hasn't been yet. */
  wants(unit: Good, i: number): boolean;
  did(unit: Good, i: number): void;
  /** What is said of a product that nothing of the kind is done to. */
  readonly none?: string;
  /** Why units like this one want nothing of what an arm gets to. */
  lacks(unit: Good, own: readonly number[]): string;
  /** About how long an arm takes for it, with the way there (s), where it is set to go `speed` times as fast as usual. */
  time(i: number, speed: number): number;
}

/** What is said where that isn't there yet: "Units have no doors yet". */
export function noneYet({ many, parts }: Product, word: string): string {
  const { called, label } = parts[word] ?? {};
  return word in parts ? `${capital(many)} have no ${called ?? label.toLowerCase()} yet` : `${capital(many)} aren’t ${word} yet`;
}
