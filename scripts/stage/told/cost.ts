/** Parts lists for reading in a terminal. */
import type { Part } from '@/core/cost/types';
import { pricedOn, sum } from '@/core/cost/words';
import { table, wrapped } from './counts';

/** Each part with its price, and beside it what it is for. */
export function partsTold(parts: readonly Part[]): string {
  const priced = table(parts.map(({ name, price }) => [name, price ? sum(price) : 'not known', price?.estimate ? 'estimate' : '']), 'lrl').split('\n'), wide = Math.max(...priced.map((l) => l.length)) + 2, said = pricedOn(parts);
  return [
    ...priced.flatMap((l, i) => wrapped([parts[i].note, parts[i].price?.note].filter(Boolean).join(' '), l.padEnd(wide), ' '.repeat(wide))).map((l) => l.trimEnd()),
    ...(said ? ['', ...wrapped(said)] : []),
  ].join('\n');
}
