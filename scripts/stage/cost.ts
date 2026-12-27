/** Parts lists and prices, for reading in a terminal. */
import type { Part, Total } from '@/core/cost/types';
import { table, wrapped } from './told';

const round = (v: number): string => (Math.round(v / 100) * 100).toLocaleString('en-US');

/** "$52,000 to 68,000". */
export function sum({ low, high, unpriced = 0 }: Pick<Total, 'low' | 'high'> & Partial<Total>): string {
  if (!high) return 'not known';
  return `$${round(low)}${round(high) === round(low) ? '' : ` to ${round(high)}`}${unpriced ? ' and more' : ''}`;
}

/** Each part with its price, and beside it what it is for. */
export function partsTold(parts: readonly Part[]): string {
  const priced = table(parts.map(({ name, price }) => [name, price ? sum(price) : 'not known', price?.estimate ? 'estimate' : '']), 'lrl').split('\n'), wide = Math.max(...priced.map((l) => l.length)) + 2;
  const seen = parts.flatMap((p) => p.price?.seen ?? []).sort()[0];
  return [
    ...priced.flatMap((l, i) => wrapped([parts[i].note, parts[i].price?.note].filter(Boolean).join(' '), l.padEnd(wide), ' '.repeat(wide))).map((l) => l.trimEnd()),
    ...(seen ? ['', `Prices were looked up on ${seen}, for new parts. Tax, freight, cables, programming and`, 'setting up aren’t in them.'] : []),
  ].join('\n');
}
