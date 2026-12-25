/** What is within an arm's reach. */
import { expect, it } from 'vitest';
import { Around } from '@/core/site/robots/work/around';
import { Plant } from '@/core/site/run/plant';
import { armAt } from '../../../../support/site/arms';
import { item, site } from '../../../../support/site/made';

const at = { x: 0, y: 0, yaw: 0 }, plant = new Plant(site(item('bench-1', 0.9, 0), item('bollard-1', 9, 0), item('operator-1', 0.8, 1.2), item('pallet-1', -1.1, 0, 0, { cartons: 1 }))), around = new Around(plant, armAt(at), 1);

it('is what stands there, people and what is far off left out, and what a robot stands on', () => {
  const parts = around.without([]).map((s) => s.part);
  expect(parts).toContain('top');
  expect(around.without([]).every((s) => Math.hypot(s.at.x, s.at.y) < 3)).toBe(true);
  expect(plant.layout.items.get('operator-1')!.solids.length).toBeGreaterThan(0);
  plant.robots = [{ id: 'main', x: 0, y: 0, r: 0.5, solids: [{ part: 'stand', shape: 'box', at: { x: 0, y: 0, z: 0, yaw: 0 }, size: [0.3, 0.3, 0.5] }] }];
  plant.advance(0.1);
  expect(around.without([]).map((s) => s.part)).toContain('stand');
});

it('is what lies there, without what the arm is to take', () => {
  const goods = plant.on('pallet-1'), all = around.without([]);
  expect(goods).toHaveLength(4);
  expect(around.without([goods[0], null]).length).toBe(all.length - 1);
});

it('is the same for as long as nobody changes what stands there', () => {
  const was = around.stands, { site: now } = plant.layout;
  plant.advance(1);
  expect(around.stands).toBe(was);
  plant.refit({ ...now, items: now.items.map((i) => (i.id === 'bollard-1' ? { ...i, at: { ...i.at, x: 12 } } : i)) });
  expect(around.stands).toBe(was);
  plant.refit({ ...now, items: now.items.map((i) => (i.id === 'bench-1' ? { ...i, at: { ...i.at, x: 0.8 } } : i)) });
  expect(around.stands).not.toBe(was);
});
