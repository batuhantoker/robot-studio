/** What lines can build, and how one is written down to start your own from. */
import type { SiteFile } from '@/core/site/file/write';
import { productOf, products } from '@/core/site/products/all';
import { rangeOf } from '@/core/site/products/own/change';
import type { OwnData } from '@/core/site/products/own/data';
import { sizeOf } from '@/core/site/products/own/make';
import { table } from './counts';

const metres = (size: readonly number[]): string => `${size.map((v) => +v.toFixed(2)).join(' × ')} m`;

/** Those that come with the studio, a line for each. */
export function productsTold(): string {
  const rows = products().map((p) => [p.id, ...[sizeOf(p), ...rangeOf({ like: p.id }, productOf)].map(metres)]);
  return `${table([['product', 'long, wide, high', 'as small as', 'as large as'], ...rows], 'llll')}\n\nHow one is written down, for your own: npm run stage -- --products ${rows.at(-1)![0]}\nWith --save <file> that is a stage which builds it.`;
}

/** The car plant with one of your own: like the car in another size, or all parts of another one written out. */
export function ownLike(id: string): SiteFile {
  const like = productOf(id), { data, one, colours: colors } = like, name = `Own ${one}`, own = `own-${id}`;
  const its: OwnData = data ? { ...data, name } : { like: id, name, size: sizeOf(like), colors };
  return { name: `${name} plant`, stage: 'cars', products: { [own]: its }, builds: own };
}
