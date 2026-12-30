import { expect, it } from 'vitest';
import { CAR } from '@/core/site/products/car/car';
import { aOf, called, capital } from '@/core/site/products/words';

it('speaks of whatever is built', () => {
  expect([aOf(CAR), aOf({ one: 'engine', many: 'engines' }), aOf({ one: 'Office chair', many: '' })]).toEqual(['a car', 'an engine', 'an Office chair']);
  expect(called(CAR)).toEqual({ one: 'car', many: 'cars' });
  expect(capital('a car goes on')).toBe('A car goes on');
});
