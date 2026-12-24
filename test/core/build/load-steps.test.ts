import { expect, it } from 'vitest';
import { stepLoad } from '@/core/build/load-steps';

const walk = (from: number, up: boolean, times: number) => Array.from({ length: times }, () => (from = stepLoad(from, up)));

it('goes up in larger steps the heavier it gets, and back down the same way', () => {
  expect(walk(0, true, 13)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.5, 2, 2.5]);
  expect(walk(9.5, true, 4)).toEqual([10, 11, 12, 13]);
  expect(walk(19, true, 8)).toEqual([20, 25, 30, 35, 40, 45, 50, 60]);
  expect(walk(90, true, 4)).toEqual([100, 120, 140, 160]);
  const up = [0, ...walk(0, true, 60)];
  expect([up[60], ...walk(up[60], false, 60)]).toEqual([...up].reverse());
});

it('goes from any weight to the next in the row, and no further than it makes sense', () => {
  expect([stepLoad(2.3, true), stepLoad(2.3, false)]).toEqual([2.5, 2]);
  expect([stepLoad(0.25, true), stepLoad(0.25, false)]).toEqual([0.3, 0.2]);
  expect([stepLoad(0, false), stepLoad(1000, true), stepLoad(990, true)]).toEqual([0, 1000, 1000]);
});
