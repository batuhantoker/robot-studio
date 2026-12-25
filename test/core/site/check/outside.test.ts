import { expect, it } from 'vitest';
import { indoors } from '@/core/site/edit/place';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { pressed, wrongs } from '../../../support/site/checks';
import { clicks } from '../../../support/site/clicks';
import { chain, item } from '../../../support/site/made';

const { site: hall } = clicks(['hall']), { at, size } = indoors(layout(hall))!, wall = at.x + size[0] / 2, but = (...items: Item[]) => ({ ...hall, items: [...hall.items, ...items] });

it('what was left outside the hall is brought in', () => {
  const s = but(item('bench-1', wall + 2, at.y));
  expect(wrongs(s)).toEqual(['Workbench stands outside the hall. [Bring it in]']);
  const after = pressed(s)!;
  expect(wrongs(after)).toEqual([]);
  expect(after.items[1].at.x).toBeLessThan(wall);
});

it('a line may lead out through the wall', () => {
  expect(wrongs(but(...chain({ x: wall - 2, y: at.y, yaw: 0 }, ['belt-1', { length: 4 }], ['belt-2', { length: 2 }])))).toEqual([]);
});

it('there is no outside without a hall', () => {
  expect(wrongs({ ...hall, items: [item('bench-1', 40)] })).toEqual([]);
});
