/** Somebody who has walked off is picked up where they are, and is where they are put. */
import { expect, it } from 'vitest';
import type { Item } from '@/core/site/types';
import { handsOn } from '../../../support/site/hands-on';
import { item } from '../../../support/site/made';

/** Dragged by so much after a while; with where they were, and where they are then. */
function dragged(items: Item[], seconds: number, dx: number, dy: number) {
  const { site, editing } = handsOn(items), [{ id }] = items, at = () => { const { x, y, yaw } = site.standing(id)!.solids[0].at; return { x, y, yaw }; };
  for (let i = 0; i < 30 * seconds; i++) site.plant.advance(1 / 30);
  const was = at(), px = (x: number, y: number) => [500 + 100 * x, 500 - 100 * y] as const;
  editing.take([id], ...px(was.x, was.y), 1);
  editing.move(...px(was.x + dx, was.y + dy));
  return { site, editing, was, now: at(), at };
}

it('stays at the pointer, and starts from there', () => {
  const ends = [item('bench-1', 5, 0), item('bench-2', -5, 0)], { site, editing, was, now, at } = dragged([item('carrier-1', 0, 0, 0, { from: 'bench-1', to: 'bench-2' }), ...ends], 3, 0.4, 2);
  expect(was.x).toBeGreaterThan(1);
  expect([now.x, now.y]).toEqual([expect.closeTo(was.x + 0.4, 0), expect.closeTo(was.y + 2, 0)]);
  editing.drop();
  expect(at()).toEqual(now);
  expect(site.plant.layout.items.get('carrier-1')!.item.at).toEqual(now);
  site.undo();
  expect(at()).toEqual({ x: 0, y: 0, yaw: 0 });
});

it('takes the round of a passer-by along as it is laid', () => {
  const round: Item = { ...item('passer-1', 0, 0, 0, { pace: 1 }), path: [[0, 0], [4, 0]] }, { site, was, now } = dragged([round], 6, 1, 2);
  // On the way back they look the other way.
  expect(Math.cos(was.yaw)).toBeLessThan(0);
  expect(now).toEqual({ x: expect.closeTo(was.x + 1, 9), y: expect.closeTo(was.y + 2, 9), yaw: was.yaw });
  expect(site.plant.layout.items.get('passer-1')!.item.at).toEqual({ x: 1, y: 2, yaw: 0 });
});
