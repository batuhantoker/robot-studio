/** All that robots do to products that stop before them. */
import type { Product } from '../../products/product';
import type { Mate } from '../../run/behaviour';
import type { Craft } from './craft';
import { fit } from './fit';
import { paint } from './paint';
import { weld } from './weld';

const MAKES = { weld, paint, fit };
export type CraftId = keyof typeof MAKES;

export const isCraft = (does: Mate['does']): does is CraftId => does in MAKES;

const kept = new WeakMap<Product, Partial<Record<CraftId, Craft>>>();

export function craftOf(product: Product, does: CraftId): Craft {
  const all = kept.get(product) ?? {};
  kept.set(product, all);
  return (all[does] ??= MAKES[does](product));
}
