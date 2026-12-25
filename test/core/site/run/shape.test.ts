import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { Plant } from '@/core/site/run/plant';
import { itemOn, solidsNow } from '@/core/site/run/shape';
import { item, site } from '../../../support/site/made';

const at = (x: number, y = 0) => ({ x, y, yaw: 0 });

it('finds the first item a ray meets, and nothing beside them', () => {
  const plant = new Plant({ id: 's', name: 'Test', items: [{ id: 'bench-1', kind: 'bench', at: at(3), set: {} }, { id: 'belt-1', kind: 'belt', at: at(6), set: {} }] });
  expect(itemOn(plant, [0, 0, 0.83], [1, 0, 0])).toMatchObject({ id: 'bench-1', top: false });
  expect(itemOn(plant, [6, 0, 4], [0, 0, -1])).toMatchObject({ id: 'belt-1', top: true, t: 3.15 });
  expect(itemOn(plant, [0, 0, 2], [1, 0, 0])).toBeNull();
  expect(solidsNow(plant, 'gone-1')).toEqual([]);
});

describe('a click', () => {
  const gate = (id: string, x: number, yaw: number) => item(id, x, 2, yaw, { stands: 'wall' });
  const plant = new Plant(site(item('hall-1', 0, 0, 0, { length: 24, width: 14 }), gate('gate-1', 12, 0), gate('gate-2', -12, Math.PI), item('bench-1', 1)));
  const on = (from: Vec3, to: Vec3) => itemOn(plant, from, [to[0] - from[0], to[1] - from[1], to[2] - from[2]])?.id ?? null;

  it('from outside goes through a wall and a gate that are cut away, to what stands in the hall or to its floor', () => {
    expect([on([25, -20, 12], [1, 0, 0.8]), on([25, 4, 3], [1, 0, 0.8]), on([25, 2, 2], [6, 2, 0])]).toEqual(['bench-1', 'bench-1', null]);
  });

  it('on a wall or a gate that is seen is theirs', () => {
    expect([on([25, -20, 12], [-12, -3, 2]), on([25, -20, 12], [-12, 2, 1.5])]).toEqual(['hall-1', 'gate-2']);
    expect([on([5, 0, 1.6], [12, -3, 1.6]), on([5, 0, 1.6], [12, 2, 1.6])]).toEqual(['hall-1', 'gate-1']);
  });
});
