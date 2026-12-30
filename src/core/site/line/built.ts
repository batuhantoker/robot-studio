/** What is built where a line stops, or brought by a conveyor for parts. */
import type { Layout } from '../layout';
import { productOf } from '../products/all';
import type { Product } from '../products/product';

export const builtAt = ({ items }: Layout, id: string): Product => productOf(items.get(id)?.it.set.product);
