/** What robots do to a product thing by thing: spot by spot, stroke by stroke, or part by part. */
import type { Vec3 } from '../../../math/linear/vec';
import type { Good } from '../../goods';
import type { Product } from '../../products/product';
import type { Mate } from '../../run/behaviour';

export interface Craft {
  does: Mate['does'];
  /** What it is done to. */
  product: Product;
  /** Where on it each of them is done, in its own frame. */
  readonly at: readonly Vec3[];
  /** Those of one seam are done one right after the other. */
  seam(i: number): string;
  /** Whether it can be done to a car as that is now, and hasn't been yet. */
  wants(car: Good, i: number): boolean;
  did(car: Good, i: number): void;
  /** Why cars like this one want nothing of what an arm gets to. */
  lacks(car: Good, own: readonly number[]): string;
  /** About how long an arm takes for it, with the way there (s), where it is set to go `speed` times as fast as usual. */
  time(i: number, speed: number): number;
}

/** To begin a sentence with. */
export const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

/** What is said where that isn't there yet: "Cars have no doors yet". */
export function noneYet({ many, parts }: Product, word: string): string {
  const { called, label } = parts[word] ?? {};
  return word === 'welded' ? `${capital(many)} aren’t welded yet` : `${capital(many)} have no ${called ?? label.toLowerCase()} yet`;
}
