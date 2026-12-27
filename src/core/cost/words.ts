/** Prices as people read them. */
import type { Part, Total } from './types';

const round = (v: number): string => (Math.round(v / 100) * 100).toLocaleString('en-US');

/** "$52,000 to 68,000". */
export function sum({ low, high, unpriced = 0 }: Pick<Total, 'low' | 'high'> & Partial<Total>): string {
  if (!high) return 'not known';
  return `$${round(low)}${round(high) === round(low) ? '' : ` to ${round(high)}`}${unpriced ? ' and more' : ''}`;
}

/** What has to be said once of all the prices of a list; '' where it has none. */
export function pricedOn(parts: readonly Part[]): string {
  const [seen] = parts.flatMap((p) => p.price?.seen ?? []).sort();
  return seen ? `Prices were looked up on ${seen}, for new parts. Tax, freight, cables, programming and setting up aren’t in them.` : '';
}
