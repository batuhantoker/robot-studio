import { expect, it } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site/made';
import { fill } from './handling';

it('a cabinet with drawers has room for goods on top, a cupboard has none', () => {
  const room = (type: string) => (Object.keys(GOODS) as GoodId[]).filter((what) => fill(new Plant(site(item('cabinet-1', 0, 0, 0, { type }))), 'cabinet-1', what).length);
  expect([room('drawers').length, room('doors')]).toEqual([Object.keys(GOODS).length, []]);
});
