/** What a panel conveyor brings: the parts one robot puts on, by turns, called as they are among goods. */
import { productOf, whatOf } from '../../products/all';

export type Brings = { product: string; brings: string };

export function broughtBy({ brings, product: id }: Brings): readonly string[] {
  const product = productOf(id);
  return product.sets[brings].parts.map((part) => whatOf(product, part));
}
