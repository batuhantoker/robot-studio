/** Somebody is put down where there is no room for them. */
import { describe, expect, it } from 'vitest';
import { LEAST, floorOf, roomAt } from '@/core/site/people/ways/floor';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const Q = Math.PI / 2;
const [belt, pallet] = [item('belt-1', 0, 0, 0, { length: 4 }), item('pallet-1', 6, 5, 0)], carrier = (x: number, y: number) => item('carrier-1', x, y, 0, { from: 'belt-1', to: 'pallet-1' });

function after(seconds: number, ...items: Item[]) {
  const plant = new Plant(site(...items));
  plant.advance(seconds);
  const { x, y } = plant.bodies().find((b) => b.id === 'carrier-1')!;
  return { room: roomAt(floorOf(plant.layout), x, y), says: plant.says('carrier-1') };
}

describe('somebody who stands too close to things', () => {
  it.each<[string, Item[]]>([
    ['in the middle of a belt', [carrier(0.3, 0)]],
    ['where a pallet meets a belt, held from two sides', [item('pallet-2', 0, 0.85, 0), carrier(0.1, 0.4)]],
  ])('gets out by themselves, %s', (_, items) => {
    const { room, says } = after(8, belt, pallet, ...items);
    expect(room).toBeGreaterThanOrEqual(LEAST - 0.01);
    expect(says).toEqual({ state: 'waits', text: 'Waits for something from Belt' });
  });

  it('says so when there is no way out', () => {
    const shut = [0.55, 1.3].flatMap((d, k) => [[-d, 0, 0], [d, 0, 0], [0, d, Q], [0, -d, Q]].map(([x, y, yaw], i) => item(`bench-${4 * k + i + 1}`, 10 + x, y, yaw, { length: 2.9 })));
    expect(after(8, belt, pallet, ...shut, carrier(10, 0)).says).toEqual({ state: 'blocked', text: 'Can’t get out of here' });
  });
});
