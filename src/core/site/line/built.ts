/** What is built where a line stops, or brought by a conveyor for parts. */
import { type Layout, runningOrder } from '../layout';
import { productOf } from '../products/all';
import type { Product } from '../products/product';

export const builtAt = ({ items }: Layout, id: string): Product => productOf(items.get(id)?.it.set.product);

/** The places where robots work on it, along each line. */
export function workedAt(layout: Layout): string[] {
  const on = new Set((layout.site.robots ?? []).map((r) => r.set?.on));
  return runningOrder(layout).reverse().filter((id) => on.has(id) && layout.items.get(id)!.kind.stops);
}
