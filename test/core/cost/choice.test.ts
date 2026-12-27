/** Which robot to take: one of the quickest, and of those the one that costs least. */
import { describe, expect, it } from 'vitest';
import { cheapest, quickest } from '@/core/cost/choice';

const one = (name: string, rate: number, low: number, high = low, unpriced = 0) => ({ name, rate, cost: { low, high, estimate: false, unpriced } });
const names = (all: readonly { name: string }[]) => all.map((a) => a.name);

describe('the quickest', () => {
  it('are all that chance could have put first', () => {
    expect(names(quickest([one('a', 100, 1), one('b', 95, 1), one('c', 94.9, 1), one('d', 60, 1)]))).toEqual(['a', 'b']);
    expect(quickest([])).toEqual([]);
  });
});

describe('the cheapest', () => {
  it('is so in the middle between its lowest and its highest price', () => {
    expect(cheapest([one('wide', 1, 10, 60), one('narrow', 1, 30, 32), one('dear', 1, 50)])!.name).toBe('narrow');
    expect(cheapest([])).toBeNull();
  });

  it('is one whose parts all have a price, if there is one', () => {
    expect(cheapest([one('half known', 1, 10, 10, 1), one('known', 1, 50)])!.name).toBe('known');
    expect(cheapest([one('a', 1, 20, 20, 1), one('b', 1, 10, 10, 2)])!.name).toBe('b');
  });
});
