/** What is said once places have been looked for. */
import { expect, it } from 'vitest';
import { freedTold, noneTold } from '@/app/site/compare/freed';

const THERE = { at: { x: 0, y: 0, yaw: 0 }, stand: 0 }, NO = 'Can’t reach Belt', told = (...gives: (typeof THERE | string)[]) => freedTold(Object.fromEntries(gives.map((g, i) => [`r${i + 1}`, g])), (key) => key.toUpperCase());

it('names the only one, and counts several', () => {
  expect(told(THERE)).toBe('R1 gets to everything from its new place.');
  expect(told(THERE, THERE, THERE)).toBe('3 robots get to everything from their new places.');
});

it('says why the first of the others has none, and how many more', () => {
  expect(told(THERE, NO)).toBe('R1 gets to everything from its new place. Found no place for R2: can’t reach Belt.');
  expect(told(NO, THERE, 'Finds no way', THERE, 'Has nothing to do there')).toBe('2 robots get to everything from their new places. Found no place for R1 and 2 more: can’t reach Belt.');
  expect(noneTold('it', 'There is no room.')).toBe('Found no place for it: there is no room.');
});
