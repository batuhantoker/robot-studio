import { expect, it } from 'vitest';
import { wayTo } from '@/ui/site/over/layer';

it('is a pixel long whichever way, and to the right when there is none', () => {
  expect(wayTo({ x: 1, y: 1 }, { x: 1, y: 9 })).toEqual({ x: 0, y: 1 });
  expect(wayTo({ x: 0, y: 0 }, { x: -3, y: 4 })).toEqual({ x: -0.6, y: 0.8 });
  for (const to of [null, { x: 5, y: 5 }]) expect(wayTo({ x: 5, y: 5 }, to)).toEqual({ x: 1, y: 0 });
});
