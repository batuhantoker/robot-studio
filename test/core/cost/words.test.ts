/** Prices as people read them. */
import { expect, it } from 'vitest';
import type { Part } from '@/core/cost/types';
import { pricedOn, sum } from '@/core/cost/words';

it('are in hundreds, and say what isn’t known', () => {
  expect([sum({ low: 44636, high: 52674 }), sum({ low: 3158, high: 3158 }), sum({ low: 0, high: 0, unpriced: 1 }), sum({ low: 900, high: 5800, unpriced: 1 })])
    .toEqual(['$44,600 to 52,700', '$3,200', 'not known', '$900 to 5,800 and more']);
});

it('are as old as the oldest of a list', () => {
  const part = (seen?: string): Part => ({ id: 'arm', name: 'Arm', note: '', price: seen ? { low: 1, high: 2, source: 'https://shop.example/', seen } : null });
  expect(pricedOn([part('2026-12-27'), part(), part('2026-11-02')])).toMatch(/^Prices were looked up on 2026-11-02, for new parts\. Tax, /);
  expect(pricedOn([part()])).toBe('');
});
