/** What the light and the camera are told of a site: how far it goes, and how far what throws shadows does. */
import { Vector3 } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import { SiteView } from '@/scene/site/view';
import { item, site } from '../../support/site/made';

beforeAll(() => {
  const noop = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) };
});

it('counts all that stands there, but only what is solid in the light throws shadows', () => {
  const view = new SiteView(), bench = item('bench-1', 2, 1), fence = item('fence-1', -5, 0, 0, {}, [[0, 0], [0, 4]]), hall = item('hall-1', 0, 0, 0, { length: 24, width: 14 }), lane = item('lane-1', 0, -5, 0, {}, [[-8, 0], [8, 0]]);
  const ends = () => [view.bounds, view.shading].map(({ min, max }) => [min.x, max.x].map((v) => Number(v.toFixed(1))));
  view.show(layout(site(hall, lane, bench, fence)));
  expect(ends()).toEqual([[-12.2, 12.2], [-5.1, 2.4]]);
  expect(view.boxes).toHaveLength(4);
  view.show(layout(site(lane, bench)));
  expect(ends()).toEqual([[-8, 8], [1.6, 2.4]]);
  // The lorry outside is there, but nobody has to see all of it at first.
  view.show(layout(site(bench, item('dock-1', 5, 1))));
  expect(ends()).toEqual([[1.6, 12.8], [1.6, 12.8]]);
  expect(view.boxes.map((b) => Number(b.max.x.toFixed(1)))).toEqual([2.4, 5.2]);
  view.show(layout(site()));
  expect([view.bounds.isEmpty(), view.shading.isEmpty(), view.solids.length]).toEqual([true, true, 0]);
});

it('says what stands between the eye and a point, wherever it is drawn, and nothing while it isn’t shown', () => {
  const view = new SiteView(), plant = new Plant(site(item('cabinet-1', 2, 1))), p = (x: number, y: number, z = 0.5) => new Vector3(x + 10, y, z);
  view.group.position.x = 10;
  view.show(plant.layout);
  view.pose(plant);
  view.group.updateMatrixWorld(true);
  expect(view.hides(p(2, -3), p(2, 4))).toBe(false);
  view.visible = true;
  expect([view.hides(p(2, -3), p(2, 4)), view.hides(p(2, -3), p(2, 0)), view.hides(p(5, -3), p(5, 4))]).toEqual([true, false, false]);
  // Its own front is seen.
  const front = view.hit({ origin: p(2, -3), direction: new Vector3(0, 1, 0) } as never)!.point;
  expect(view.hides(p(2, -3), front)).toBe(false);
});
