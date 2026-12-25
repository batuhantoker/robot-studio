/** What the light and the camera are told of a site: how far it goes, and how far what throws shadows does. */
import { beforeAll, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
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
  view.show(layout(site()));
  expect([view.bounds.isEmpty(), view.shading.isEmpty(), view.solids.length]).toEqual([true, true, 0]);
});
