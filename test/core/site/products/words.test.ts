import { expect, it } from 'vitest';
import { CAR } from '@/core/site/products/car/car';
import { aOf, called, capital } from '@/core/site/products/words';

it('speaks of whatever is built', () => {
  expect([aOf(CAR), aOf({ one: 'engine', many: 'engines' }), aOf({ one: 'Office chair', many: '' })]).toEqual(['a car', 'an engine', 'an Office chair']);
  // Abbreviations are spelled out.
  expect(['SUV', 'LED lamp', 'USB hub', 'PC', 'EV'].map((one) => aOf({ one, many: '' }))).toEqual(['an SUV', 'an LED lamp', 'a USB hub', 'a PC', 'an EV']);
  expect(called(CAR)).toEqual({ one: 'car', many: 'cars' });
  expect(capital('a car goes on')).toBe('A car goes on');
});
