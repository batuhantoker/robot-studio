import { expect, it } from 'vitest';
import { clock, duration, hourly } from '@/core/site/run/counts/duration';

it('reads as on a clock', () => {
  expect([0, 42.9, 200, 3599.99, 3600, 4920, 36060].map(clock)).toEqual(['0:00 min', '0:42 min', '3:20 min', '59:59 min', '1:00 h', '1:22 h', '10:01 h']);
});

it('tells how long something takes no finer than is of use', () => {
  expect([1.733, 6, 9.96, 58.4, 99.6, 550].map(duration)).toEqual(['1.7 s', '6 s', '10 s', '58 s', '1:40 min', '9:10 min']);
});

it('tells how many an hour, with a tenth where that matters', () => {
  expect([0, 0.449, 6.52, 9.97, 160.4].map(hourly)).toEqual(['0', '0.4', '6.5', '10', '160']);
});
