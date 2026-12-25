import { expect, it, vi } from 'vitest';
import { layout } from '@/core/site/layout';
import { groupsOf } from '@/ui/site/list/groups';
import { flowsOf, robotSays } from '@/ui/site/run/flows';
import { chain, item, site } from '../../../support/site';
import { at, line, meeting, milling } from '../../../support/shops';

vi.mock('@/core/site/belts/all', async () => ({ BELTS: (await import('../../../support/kinds')).BELTS }));
vi.mock('@/core/site/machines/all', async () => ({ MACHINES: (await import('../../../support/kinds')).MACHINES }));
vi.mock('@/core/site/people/all', async () => ({ PEOPLE: (await import('../../../support/kinds')).PEOPLE }));

const rows = (...items: Parameters<typeof site>) => flowsOf(layout(site(...items)));

it('has a row for what parts come from, meet in, are worked on in and go to, the way they go', () => {
  expect(rows(...milling(20, 2, 6, ['station-1'], ['belt-3']))).toEqual([{ title: 'Line', ids: ['infeed-1', 'mill-1', 'station-1', 'outfeed-1'] }]);
  const [{ ids }] = rows(...meeting(6, 6));
  expect(ids.slice(-2)).toEqual(['merge-1', 'outfeed-1']);
  expect([...ids].sort()).toEqual(['infeed-1', 'infeed-2', 'merge-1', 'outfeed-1']);
});

it('has none for plain belts, people and furniture', () => {
  expect(rows(...chain(at(0), ['belt-1'], ['belt-2']), item('belt-3', 0, 5), item('bench-1', 0, 8), item('operator-1', 0, 9))).toEqual([]);
});

it('numbers the lines as they stand, also past one without a row, and tells apart what stands alone', () => {
  const found = rows(...line({}, ['belt-1']), ...chain(at(0, 5), ['belt-2'], ['belt-3']), ...chain(at(0, 9), ['infeed-2'], ['belt-4']), item('mill-1', 0, 14));
  expect(found).toEqual([{ title: 'Line', ids: ['infeed-1', 'outfeed-1'] }, { title: 'Line 3', ids: ['infeed-2'] }, { title: 'On their own', ids: ['mill-1'] }]);
});

it('gives a line the number it has in the list of what is on the stage', () => {
  const back = chain(at(0, 5), ['belt-2'], ['outfeed-2']), all = [...chain(at(0), ['infeed-1'], ['belt-1']), ...back, ...chain(at(0, 9), ['infeed-3'], ['outfeed-3'])];
  for (const items of [all, [...all].reverse()]) {
    const there = layout(site(...items)), listed = new Map(groupsOf(there).map(({ title, ids }) => [title, ids]));
    for (const { title, ids } of flowsOf(there)) for (const id of ids) expect([title, listed.get(title)!.includes(id)]).toEqual([title, true]);
  }
});

it('tells what a robot does: its motion, or that it holds still', () => {
  expect(robotSays({ label: 'Pick and place', plays: true })).toEqual({ state: 'works', text: 'Pick and place' });
  // In control it goes by the mode it is in.
  for (const doing of [null, { label: 'Stage', plays: false }]) expect(robotSays(doing)).toEqual({ state: 'waits', text: 'Holds its pose' });
  expect(robotSays({ label: 'Not loaded', plays: false }).text).toBe('Not loaded');
});
