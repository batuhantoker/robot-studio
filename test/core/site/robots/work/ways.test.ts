/** The ways out of the spot a good lies in. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { type GoodId, newGood } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import { nextOn, waysOut } from '@/core/site/robots/work/ways';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

/** From what stands at (0, 0), facing +x, with these solids round it. */
function ways(id: string, what: GoodId, z: number, set: Settings = {}, all: { x: number; top: number }[] = [], served = false) {
  const lay = layout(site(item(id, 0, 0, 0, set), ...(served ? [item('truck-1', 5, 5), item('dock-1', 9)] : []))), placed = lay.items.get(id)!, good = newGood(what, 'g'), at = { x: 0, y: 0, z, yaw: 0 }, tip: Vec3 = [0, 0, z + good.size[2]];
  return waysOut(placed, placed.solids, all.map(({ x, top }) => ({ part: 'by', shape: 'box', at: { x, y: 0, z: 0, yaw: 0 }, size: [0.2, 0.2, top] })), good, at, tip, nextOn(lay, id));
}

describe('from what is open above', () => {
  it('straight up is the first, a little or past what stands beside it', () => {
    const [free] = ways('bench-1', 'box', 0.85), [past] = ways('bench-1', 'box', 0.85, {}, [{ x: 0.25, top: 1.3 }]), [far] = ways('bench-1', 'box', 0.85, {}, [{ x: 0.9, top: 1.3 }]);
    expect(free).toHaveLength(2);
    expect(free[1][2] - free[0][2]).toBeCloseTo(0.1);
    expect(past[1][2] - past[0][2]).toBeCloseTo(1.3 - 0.85 + 0.08);
    expect(far).toEqual(free);
  });

  it('is as high as the next pallet will be stacked where a truck brings one', () => {
    const [once] = ways('pallet-1', 'carton', 0.15, { cartons: 3 }), [served] = ways('pallet-1', 'carton', 0.15, { cartons: 3 }, [], true);
    expect(served[1][2]).toBeGreaterThan(once[1][2] + 0.5);
  });
});

it('from under a roof the way out by the front is the first', () => {
  const [first] = ways('press-1', 'blank', 0.9);
  expect(first).toHaveLength(3);
  expect(first[2][0]).toBeGreaterThan(0.4);
  expect(first[2][2] - first[0][2]).toBeLessThan(0.1);
});
