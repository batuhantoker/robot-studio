/** What lines can build, and how large it can be. */
import { productOf, products } from '@/core/site/products/all';
import { rangeOf } from '@/core/site/products/own/change';
import { sizeOf } from '@/core/site/products/own/make';
import { table } from './counts';

const metres = (size: readonly number[]): string => `${size.map((v) => +v.toFixed(2)).join(' × ')} m`;

/** Those that come with the studio, a line for each. */
export function productsTold(): string {
  const rows = products().map((p) => [p.id, ...[sizeOf(p), ...rangeOf({ like: p.id }, productOf)].map(metres)]);
  return `${table([['product', 'long, wide, high', 'as small as', 'as large as'], ...rows], 'llll')}\n\nHow one is written down, for your own: npm run stage -- --products ${rows.at(-1)![0]}\nWith --save <file> that is a stage which builds it.`;
}
