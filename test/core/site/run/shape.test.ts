import { expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { itemOn, solidsNow } from '@/core/site/run/shape';

const at = (x: number, y = 0) => ({ x, y, yaw: 0 });

it('finds the first item a ray meets, and nothing beside them', () => {
  const plant = new Plant({ id: 's', name: 'Test', items: [{ id: 'bench-1', kind: 'bench', at: at(3), set: {} }, { id: 'belt-1', kind: 'belt', at: at(6), set: {} }] });
  expect(itemOn(plant, [0, 0, 0.83], [1, 0, 0])).toMatchObject({ id: 'bench-1', top: false });
  expect(itemOn(plant, [6, 0, 4], [0, 0, -1])).toMatchObject({ id: 'belt-1', top: true, t: 3.15 });
  expect(itemOn(plant, [0, 0, 2], [1, 0, 0])).toBeNull();
  expect(solidsNow(plant, 'gone-1')).toEqual([]);
});
