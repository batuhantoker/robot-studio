import { expect, it, vi } from 'vitest';
import { layout } from '@/core/site/layout';
import { leads, reached } from '@/core/site/run/counts/leads';
import { item, site } from '../../../../support/site/made';
import { milling, parting, ring } from '../../../../support/site/stages/shops';

vi.mock('@/core/site/belts/all', async () => ({ BELTS: (await import('../../../../support/site/stages/kinds')).BELTS }));
vi.mock('@/core/site/machines/all', async () => ({ MACHINES: (await import('../../../../support/site/stages/kinds')).MACHINES }));
vi.mock('@/core/site/people/all', async () => ({ PEOPLE: (await import('../../../../support/site/stages/kinds')).PEOPLE }));

it('goes over joints, and in the hands of whoever works there', () => {
  const on = leads(layout(site(...milling(20))));
  expect([on.get('infeed-1'), on.get('belt-1'), on.get('mill-1'), on.get('outfeed-1')]).toEqual([[{ to: 'belt-1' }], [{ to: 'mill-1', by: 'operator-1' }], [{ to: 'belt-2', by: 'operator-1' }], []]);
  expect(reached(on, 'infeed-1')).toEqual(['infeed-1', 'belt-1', 'operator-1', 'mill-1', 'belt-2', 'outfeed-1']);
});

it('goes in the hands of a robot that has a job there, and of no other', () => {
  const items = milling(20).filter(({ id }) => id !== 'operator-1'), at = { x: 0, y: 0, yaw: 0 }, set = { from: 'belt-1', at: 'mill-1', to: 'belt-2' };
  const on = leads(layout({ ...site(...items), robots: [{ key: 'main', at, set: { stand: 0.4 } }, { key: 'r2', at, set }] }));
  expect([on.get('belt-1'), on.get('mill-1'), on.get('main')]).toEqual([[{ to: 'mill-1', by: 'r2' }], [{ to: 'belt-2', by: 'r2' }], []]);
  expect(reached(on, 'infeed-1')).toEqual(['infeed-1', 'belt-1', 'r2', 'mill-1', 'belt-2', 'outfeed-1']);
});

it('goes round a ring once', () => {
  expect(reached(leads(layout(site(...ring()))), 'bend-1')).toEqual(['bend-1', 'bend-2', 'belt-1', 'bend-3', 'bend-4', 'merge-1']);
});

it('goes every way there is, and leaves out what is gone', () => {
  const all = layout(site(...parting({}, 'turn', true), item('operator-1', 0, 9, 0, { from: 'belt-2', at: 'mill-9', to: 'belt-1' })));
  expect(leads(all).get('split-1')).toEqual([{ to: 'belt-1' }, { to: 'belt-2' }]);
  expect(leads(all).get('belt-2')).toEqual([{ to: 'outfeed-2' }, { to: 'belt-1', by: 'operator-1' }]);
  expect(reached(leads(all), 'belt-2')).toEqual(['belt-2', 'outfeed-2', 'operator-1', 'belt-1', 'outfeed-1']);
});
