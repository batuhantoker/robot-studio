import { expect, it } from 'vitest';
import { underPixel } from '@/app/controller/site/edit/under';
import { handsOn, px } from '../../../../support/hands-on';
import { item } from '../../../../support/site';

it('is the nearest of things and robots, and says how high up it was met', () => {
  const { studio, seen } = handsOn([item('bench-1', 0, 0)]), at = (robots?: boolean) => underPixel(studio, ...px(0, 0), robots);
  const bench = at()!;
  expect(bench).toMatchObject({ id: 'bench-1', robot: false });
  expect(bench.height).toBeGreaterThan(0.5);
  seen.robot = { key: 'main', d: 20 - bench.height - 0.3 };
  expect(at()).toEqual({ id: 'main', robot: true, height: expect.closeTo(bench.height + 0.3, 9) });
  expect(at(false)!.id).toBe('bench-1');
  seen.robot.d = 20 - bench.height + 0.3;
  expect(at()!.id).toBe('bench-1');
  expect(underPixel(studio, ...px(4, 4))).toMatchObject({ id: 'main' });
  seen.robot = null;
  expect(underPixel(studio, ...px(4, 4))).toBeNull();
});
