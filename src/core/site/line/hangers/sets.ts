/** What a panel conveyor brings: the parts one robot puts on, by turns, called as they are among goods. */
import type { ChoiceField } from '../../kind';
import { productOf, whatOf } from '../../products/all';

export interface Brings {
  brings: string;
  product?: string;
}

export function broughtBy({ brings, product: id }: Brings): readonly string[] {
  const product = productOf(id);
  return product.sets[brings].parts.map((part) => whatOf(product, part));
}

export const setField: ChoiceField = { type: 'choice', label: 'What it brings', options: Object.entries(productOf('car').sets).map(([id, { label }]) => [id, label] as const), start: 'left' };
