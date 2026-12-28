/** The part that something on the stage holds. */
import { expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { partOn } from '@/core/site/surface/held';
import { item, site } from '../../../support/site/made';

it('is where its holder stands, and there is none on anything else', () => {
  const stage = layout(site(item('holder-1', 1, 2, 0.5, { part: 'hood' }), item('table-1', 4, 0))), held = partOn(stage, 'holder-1')!, { kind, it: its } = stage.items.get('holder-1')!;
  expect(held).toMatchObject({ id: 'holder-1', at: { x: 1, y: 2, yaw: 0.5 } });
  expect(held.patch).toBe(kind.surface!(its));
  expect(['table-1', 'holder-2', undefined, null, 3].map((id) => partOn(stage, id))).toEqual([null, null, null, null, null]);
});
