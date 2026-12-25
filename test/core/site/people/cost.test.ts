import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { hall } from './rooms';

/** What every step of a run takes (ms). */
function costs(people: number, steps: number): number[] {
  const plant = new Plant(hall(people));
  return Array.from({ length: steps }, () => {
    const from = performance.now();
    plant.advance(1 / 30);
    return performance.now() - from;
  });
}

it('thirty people in a hall with 150 things take a small part of a picture a step, on a slow computer too', () => {
  expect(hall(30).items.length).toBe(180);
  // The same run every time, so that what the computer does besides can be left out.
  const runs = Array.from({ length: 4 }, () => costs(30, 900)), steps = runs[0].map((_, i) => Math.min(...runs.map((r) => r[i])));
  expect(steps.reduce((sum, ms) => sum + ms, 0) / steps.length).toBeLessThan(4);
  expect(Math.max(...steps)).toBeLessThan(33);
});
