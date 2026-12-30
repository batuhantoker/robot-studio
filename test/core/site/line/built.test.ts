import { expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { builtAt, workedAt } from '@/core/site/line/built';
import { chain, item, site } from '../../../support/site/made';

const robot = (key: string, on: string) => ({ key, at: { x: 0, y: 5, yaw: 0 }, set: { on } });

it('is built by robots at some places of a line, which are told along it', () => {
  // By their names they would come in another order.
  const items = [...chain({ x: 0, y: 0, yaw: 0 }, ['station-10'], ['station-2'], ['tunnel-1'], ['station-1', { product: 'cabinet' }]), item('holder-1', 0, 9)], all = layout({ ...site(...items), robots: [robot('main', 'station-1'), robot('r2', 'station-10'), robot('r3', 'station-10'), robot('r4', 'holder-1'), robot('r5', 'gone')] });
  expect(workedAt(all)).toEqual(['station-10', 'station-1']);
  expect([builtAt(all, 'station-10').id, builtAt(all, 'station-1').id]).toEqual(['car', 'cabinet']);
});
