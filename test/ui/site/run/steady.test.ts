import { expect, it } from 'vitest';
import type { Verdict } from '@/core/site/run/counts/verdict';
import { rateOf, steadily } from '@/ui/site/run/steady';

const pace = (s: number): Verdict => ({ words: [{ thing: 'mill-1' }, ` sets the pace: ${s} s a part.`] });
const full: Verdict = { words: ['The line is full.'] };

it('shows a new sentence once it has held for a moment, its numbers at once', () => {
  const show = steadily();
  expect(show(pace(58))).toEqual(pace(58));
  expect(show(pace(57))).toEqual(pace(57));
  // Two that take turns don't flicker.
  for (let i = 0; i < 20; i++) expect(show(i % 2 ? pace(57) : full)).toEqual(pace(57));
  expect([1, 2, 3, 4].map(() => show(full))).toEqual([pace(57), pace(57), pace(57), full]);
});

it('shows it at once when the stage has changed', () => {
  const show = steadily();
  show(pace(58));
  expect(show(full, true)).toEqual(full);
  expect(show({ words: [{ thing: 'mill-2' }, ' sets the pace: 58 s a part.'] })).toEqual(full);
});

it('keeps the whole number while the rate wavers between two, and follows when it moves', () => {
  const tally = { rate: 0, went: 99 }, at = (rate: number) => rateOf(Object.assign(tally, { rate }));
  expect([465.4, 465.6, 465.49, 465.51].map(at)).toEqual(['465', '465', '465', '465']);
  expect([466.1, 465.5, 465.2, 0].map(at)).toEqual(['466', '466', '465', '0']);
});

it('says about how many an hour while only a few have gone out', () => {
  const at = (rate: number, went: number) => rateOf({ rate, went });
  expect([at(0, 0), at(187.4, 9), at(1234, 14), at(8.2, 3)]).toEqual(['0', '≈190', '≈1200', '≈8']);
  expect([at(187.4, 15), at(1234, 40)]).toEqual(['187', '1234']);
});
